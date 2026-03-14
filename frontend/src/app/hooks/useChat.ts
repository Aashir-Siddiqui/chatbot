"use client";

import { useState, useCallback, useEffect } from "react";
import { Message, Thread, ToolCall } from "../types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

function genId() {
  return Math.random().toString(36).slice(2, 10);
}
function genThreadId() {
  return "thread_" + genId();
}

export function useChat() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, Message[]>>({});
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingThreads, setLoadingThreads] = useState(true);

  const activeMessages = activeThreadId ? (messages[activeThreadId] ?? []) : [];

  // ── Load threads from backend only ──────────────────────────
  const fetchThreads = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/threads`);
      const data = await res.json();
      if (!data.threads?.length) return;
      const loaded: Thread[] = data.threads.map(
        (t: { id: string; title: string; createdAt: string }) => ({
          id: t.id,
          title: t.title || "Chat",
          createdAt: new Date(t.createdAt || Date.now()),
        }),
      );
      setThreads(loaded);
    } catch {}
  }, []);

  useEffect(() => {
    fetchThreads().finally(() => setLoadingThreads(false));
  }, [fetchThreads]);

  // ── Create new thread (local only until first message) ──────
  const createThread = useCallback((): string => {
    const id = genThreadId();
    setThreads((prev) => [
      { id, title: "New Chat", createdAt: new Date() },
      ...prev,
    ]);
    setActiveThreadId(id);
    setMessages((prev) => ({ ...prev, [id]: [] }));
    return id;
  }, []);

  // ── Select thread and load history from backend ──────────────
  const selectThread = useCallback(async (threadId: string) => {
    setActiveThreadId(threadId);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/history/${threadId}`);
      if (res.ok) {
        const data = await res.json();
        const loaded: Message[] = data.messages.map(
          (m: { role: string; content: string; tools?: ToolCall[] }) => ({
            id: genId(),
            role: m.role as "user" | "assistant",
            content: m.content,
            createdAt: new Date(),
            tools: m.tools ?? [],
          }),
        );
        setMessages((prev) => ({ ...prev, [threadId]: loaded }));
      }
    } catch {}
  }, []);

  // ── Send message ─────────────────────────────────────────────
  const sendMessage = useCallback(
    async (content: string) => {
      if (!content.trim() || streaming) return;

      let threadId = activeThreadId;
      if (!threadId) threadId = createThread();

      setError(null);

      // User message
      const userMsg: Message = {
        id: genId(),
        role: "user",
        content,
        createdAt: new Date(),
      };
      setMessages((prev) => ({
        ...prev,
        [threadId!]: [...(prev[threadId!] ?? []), userMsg],
      }));

      // Update thread title from first message
      setThreads((prev) =>
        prev.map((t) =>
          t.id === threadId
            ? {
                ...t,
                title:
                  t.title === "New Chat"
                    ? content.slice(0, 45) + (content.length > 45 ? "…" : "")
                    : t.title,
              }
            : t,
        ),
      );

      // Placeholder assistant message
      const aId = genId();
      setMessages((prev) => ({
        ...prev,
        [threadId!]: [
          ...(prev[threadId!] ?? []),
          {
            id: aId,
            role: "assistant",
            content: "",
            createdAt: new Date(),
            tools: [],
            activeTools: [],
          },
        ],
      }));

      setStreaming(true);

      try {
        const res = await fetch(`${API_BASE}/chat/stream`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: content, thread_id: threadId }),
        });

        if (!res.ok) throw new Error(`Server error: ${res.status}`);
        if (!res.body) throw new Error("No response body");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const raw = line.slice(6).trim();
            if (raw === "[DONE]") break;
            try {
              const parsed = JSON.parse(raw);
              if (parsed.type === "error") throw new Error(parsed.error);

              if (parsed.type === "tool_start") {
                const tc: ToolCall = {
                  tool: parsed.tool,
                  label: parsed.label,
                  icon: parsed.icon,
                  input: parsed.input,
                };
                setMessages((prev) => {
                  const msgs = [...(prev[threadId!] ?? [])];
                  const idx = msgs.findIndex((m) => m.id === aId);
                  if (idx !== -1)
                    msgs[idx] = {
                      ...msgs[idx],
                      activeTools: [...(msgs[idx].activeTools ?? []), tc],
                    };
                  return { ...prev, [threadId!]: msgs };
                });
              }

              if (parsed.type === "tool_end") {
                setMessages((prev) => {
                  const msgs = [...(prev[threadId!] ?? [])];
                  const idx = msgs.findIndex((m) => m.id === aId);
                  if (idx !== -1) {
                    const active = msgs[idx].activeTools ?? [];
                    const done = active.find((t) => t.tool === parsed.tool);
                    msgs[idx] = {
                      ...msgs[idx],
                      tools: done
                        ? [...(msgs[idx].tools ?? []), done]
                        : msgs[idx].tools,
                      activeTools: active.filter((t) => t.tool !== parsed.tool),
                    };
                  }
                  return { ...prev, [threadId!]: msgs };
                });
              }

              if (parsed.type === "token" && parsed.token) {
                setMessages((prev) => {
                  const msgs = [...(prev[threadId!] ?? [])];
                  const idx = msgs.findIndex((m) => m.id === aId);
                  if (idx !== -1)
                    msgs[idx] = {
                      ...msgs[idx],
                      content: msgs[idx].content + parsed.token,
                    };
                  return { ...prev, [threadId!]: msgs };
                });
              }
            } catch (err) {
              if (
                err instanceof Error &&
                err.message.startsWith("Server error")
              )
                throw err;
            }
          }
        }

        // Refresh threads list after message so new thread appears in sidebar
        await fetchThreads();
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : "Unknown error";
        setError(msg);
        setMessages((prev) => ({
          ...prev,
          [threadId!]: (prev[threadId!] ?? []).filter((m) => m.id !== aId),
        }));
      } finally {
        setMessages((prev) => {
          const msgs = [...(prev[threadId!] ?? [])];
          const idx = msgs.findIndex((m) => m.id === aId);
          if (idx !== -1) msgs[idx] = { ...msgs[idx], activeTools: [] };
          return { ...prev, [threadId!]: msgs };
        });
        setStreaming(false);
      }
    },
    [activeThreadId, streaming, createThread, fetchThreads],
  );

  return {
    threads,
    activeThreadId,
    activeMessages,
    streaming,
    error,
    loadingThreads,
    createThread,
    selectThread,
    sendMessage,
  };
}
