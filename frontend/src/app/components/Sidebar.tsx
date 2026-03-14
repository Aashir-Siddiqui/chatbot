"use client";

import { Thread } from "../types";
import {
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  MessageSquare,
  Bot,
  X,
  Loader2,
} from "lucide-react";

interface SidebarProps {
  threads: Thread[];
  activeThreadId: string | null;
  collapsed: boolean;
  mobileOpen: boolean;
  loadingThreads?: boolean;
  onToggle: () => void;
  onMobileClose: () => void;
  onNewChat: () => void;
  onSelectThread: (id: string) => void;
}

function timeAgo(date: Date): string {
  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function SidebarContent({
  threads,
  activeThreadId,
  collapsed,
  loadingThreads,
  onToggle,
  onNewChat,
  onSelectThread,
  onMobileClose,
  isMobile = false,
}: SidebarProps & { isMobile?: boolean }) {
  const expanded = !collapsed || isMobile;

  return (
    <div
      style={{
        background: "var(--color-surface)",
        borderColor: "var(--color-border)",
      }}
      className={`flex flex-col h-full border-r transition-all duration-300 ${!isMobile ? (collapsed ? "w-14" : "w-64") : "w-72"}`}
    >
      {/* Header */}
      <div
        style={{ borderColor: "var(--color-border)" }}
        className="flex items-center justify-between px-3 py-4 border-b h-14 flex-shrink-0"
      >
        {expanded && (
          <div className="flex items-center gap-2">
            <Bot style={{ color: "var(--color-accent)" }} className="w-5 h-5" />
            <span
              style={{ color: "var(--color-text)" }}
              className="text-sm font-semibold tracking-wide"
            >
              LangGraph
            </span>
          </div>
        )}
        {!isMobile && (
          <button
            onClick={onToggle}
            style={{ color: "var(--color-text-muted)" }}
            className="p-1.5 rounded-md hover:opacity-80 transition-opacity ml-auto"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        )}
        {isMobile && (
          <button
            onClick={onMobileClose}
            style={{ color: "var(--color-text-muted)" }}
            className="p-1.5 rounded-md hover:opacity-80 transition-opacity ml-auto"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* New Chat */}
      <div className="px-2 py-3 flex-shrink-0">
        <button
          onClick={() => {
            onNewChat();
            if (isMobile) onMobileClose();
          }}
          style={{
            color: "var(--color-text-muted)",
            borderColor: "var(--color-border)",
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm border hover:opacity-80 transition-opacity ${!expanded ? "justify-center" : ""}`}
        >
          <Plus className="w-4 h-4 flex-shrink-0" />
          {expanded && <span>New Chat</span>}
        </button>
      </div>

      {/* Thread list */}
      <div className="flex-1 overflow-y-auto px-2 space-y-0.5 scrollbar-thin">
        {expanded && threads.length > 0 && (
          <p
            style={{ color: "var(--color-text-faint)" }}
            className="text-[10px] uppercase tracking-widest px-2 py-1.5 font-medium"
          >
            Recent
          </p>
        )}

        {loadingThreads && expanded && (
          <div
            style={{ color: "var(--color-text-faint)" }}
            className="flex items-center justify-center gap-2 py-6"
          >
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span className="text-xs">Loading chats…</span>
          </div>
        )}

        {!loadingThreads &&
          threads.map((thread) => {
            const isActive = thread.id === activeThreadId;
            return (
              <button
                key={thread.id}
                onClick={() => {
                  onSelectThread(thread.id);
                  if (isMobile) onMobileClose();
                }}
                style={{
                  background: isActive
                    ? "var(--color-surface-2)"
                    : "transparent",
                  color: isActive
                    ? "var(--color-text)"
                    : "var(--color-text-muted)",
                }}
                className={`w-full flex items-center gap-2.5 px-2 py-2 rounded-lg text-left hover:opacity-90 transition-opacity ${!expanded ? "justify-center" : ""}`}
              >
                <MessageSquare
                  style={{
                    color: isActive
                      ? "var(--color-accent)"
                      : "var(--color-text-faint)",
                  }}
                  className="w-4 h-4 flex-shrink-0"
                />
                {expanded && (
                  <div className="flex-1 min-w-0">
                    <p className="text-sm truncate leading-tight">
                      {thread.title}
                    </p>
                    <p
                      style={{ color: "var(--color-text-faint)" }}
                      className="text-[10px] mt-0.5"
                    >
                      {timeAgo(thread.createdAt)}
                    </p>
                  </div>
                )}
              </button>
            );
          })}

        {!loadingThreads && expanded && threads.length === 0 && (
          <div className="px-2 py-8 text-center">
            <MessageSquare
              style={{ color: "var(--color-text-faint)" }}
              className="w-6 h-6 mx-auto mb-2"
            />
            <p style={{ color: "var(--color-text-faint)" }} className="text-xs">
              No chats yet
            </p>
          </div>
        )}
      </div>

      {/* Footer */}
      {expanded && activeThreadId && (
        <div
          style={{ borderColor: "var(--color-border)" }}
          className="px-3 py-3 border-t flex-shrink-0"
        >
          <p
            style={{ color: "var(--color-text-faint)" }}
            className="text-[9px] uppercase tracking-widest mb-0.5"
          >
            Active Thread
          </p>
          <p
            style={{ color: "var(--color-text-faint)" }}
            className="text-[10px] font-mono truncate"
          >
            {activeThreadId}
          </p>
        </div>
      )}
    </div>
  );
}

export default function Sidebar(props: SidebarProps) {
  return (
    <>
      <aside className="hidden md:flex h-full flex-shrink-0">
        <SidebarContent {...props} isMobile={false} />
      </aside>

      {props.mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={props.onMobileClose}
          />
          <div className="relative z-10 h-full">
            <SidebarContent {...props} isMobile={true} />
          </div>
        </div>
      )}
    </>
  );
}
