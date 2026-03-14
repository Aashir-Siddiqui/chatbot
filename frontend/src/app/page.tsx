"use client";

import { useState } from "react";
import Sidebar from "./components/Sidebar";
import ChatArea from "./components/ChatArea";
import ChatInput from "./components/ChatInput";
import { useChat } from "./hooks/useChat";
import { Menu } from "lucide-react";

export default function ChatPage() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const {
    threads,
    activeThreadId,
    activeMessages,
    streaming,
    error,
    loadingThreads,
    createThread,
    selectThread,
    sendMessage,
  } = useChat();

  const activeTitle = activeThreadId
    ? (threads.find((t) => t.id === activeThreadId)?.title ?? "Chat")
    : "New Chat";

  return (
    <div
      style={{ background: "var(--color-bg)", color: "var(--color-text)" }}
      className="flex h-screen overflow-hidden"
    >
      <Sidebar
        threads={threads}
        activeThreadId={activeThreadId}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileOpen}
        loadingThreads={loadingThreads}
        onToggle={() => setSidebarCollapsed((p) => !p)}
        onMobileClose={() => setMobileOpen(false)}
        onNewChat={createThread}
        onSelectThread={selectThread}
      />

      <main className="flex flex-col flex-1 min-w-0 h-full">
        <header
          style={{ borderColor: "var(--color-border)" }}
          className="h-14 flex items-center gap-3 px-4 border-b flex-shrink-0"
        >
          <button
            style={{ color: "var(--color-text-muted)" }}
            className="md:hidden p-1.5 rounded-md hover:opacity-80 transition-opacity"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="w-5 h-5" />
          </button>
          <span
            style={{ color: "var(--color-text-muted)" }}
            className="text-sm font-medium truncate flex-1"
          >
            {activeTitle}
          </span>
          {activeThreadId && (
            <span
              style={{ color: "var(--color-text-faint)" }}
              className="text-[10px] font-mono hidden sm:block flex-shrink-0"
            >
              {activeThreadId}
            </span>
          )}
        </header>

        <ChatArea
          messages={activeMessages}
          streaming={streaming}
          error={error}
        />
        <ChatInput
          onSend={sendMessage}
          disabled={streaming}
          streaming={streaming}
        />
      </main>
    </div>
  );
}
