"use client";

import { useEffect, useRef } from "react";
import { Message } from "../types";
import MessageBubble from "./MessageBubble";
import { Bot } from "lucide-react";

interface ChatAreaProps {
  messages: Message[];
  streaming: boolean;
  error: string | null;
}

export default function ChatArea({
  messages,
  streaming,
  error,
}: ChatAreaProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 px-4">
        <div
          style={{
            background: "var(--color-surface)",
            border: "1px solid var(--color-border)",
          }}
          className="w-12 h-12 rounded-2xl flex items-center justify-center"
        >
          <Bot style={{ color: "var(--color-accent)" }} className="w-6 h-6" />
        </div>
        <div className="text-center">
          <h2
            style={{ color: "var(--color-text)" }}
            className="font-semibold text-lg"
          >
            How can I help?
          </h2>
          <p
            style={{ color: "var(--color-text-muted)" }}
            className="text-sm mt-1"
          >
            Web Search · Wikipedia
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 scrollbar-thin">
      <div className="max-w-3xl mx-auto space-y-6">
        {messages.map((msg, i) => (
          <MessageBubble
            key={msg.id}
            message={msg}
            isStreaming={
              streaming && msg.role === "assistant" && i === messages.length - 1
            }
          />
        ))}

        {error && (
          <div
            style={{
              background: "var(--color-error-bg)",
              border: "1px solid var(--color-error)",
              color: "var(--color-error)",
            }}
            className="flex items-center gap-2 px-4 py-3 rounded-xl text-sm"
          >
            <span>⚠</span>
            <span>{error}</span>
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </div>
  );
}
