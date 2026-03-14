"use client";

import { useState, useRef, useEffect, KeyboardEvent } from "react";
import { ArrowUp, Square } from "lucide-react";

interface ChatInputProps {
  onSend: (message: string) => void;
  disabled: boolean;
  streaming: boolean;
}

export default function ChatInput({
  onSend,
  disabled,
  streaming,
}: ChatInputProps) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 160) + "px";
  }, [value]);

  function handleSubmit() {
    if (!value.trim() || disabled) return;
    onSend(value.trim());
    setValue("");
  }

  function handleKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  }

  const canSend = value.trim().length > 0 && !disabled;

  return (
    <div className="px-4 pb-4 pt-2">
      <div
        style={{
          background: "var(--color-surface)",
          border: `1px solid var(--color-border)`,
        }}
        className="max-w-3xl mx-auto flex items-end gap-2 rounded-2xl px-4 py-3 transition-all duration-150 focus-within:border-[var(--color-accent)]"
      >
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKey}
          disabled={disabled}
          placeholder={streaming ? "AI is responding…" : "Message LangGraph…"}
          rows={1}
          style={{ color: "var(--color-text)" }}
          className="flex-1 bg-transparent resize-none outline-none text-sm leading-relaxed max-h-40 py-0.5 placeholder:opacity-40 disabled:opacity-50"
        />

        <button
          onClick={handleSubmit}
          disabled={!canSend}
          style={{
            background: canSend
              ? "var(--color-accent)"
              : "var(--color-surface-2)",
            color: canSend
              ? "#fff"
              : streaming
                ? "var(--color-accent)"
                : "var(--color-text-faint)",
          }}
          className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 mb-0.5 transition-opacity duration-150 disabled:cursor-not-allowed hover:opacity-90"
        >
          {streaming ? (
            <Square className="w-3 h-3 fill-current" />
          ) : (
            <ArrowUp className="w-4 h-4" />
          )}
        </button>
      </div>

      <p
        style={{ color: "var(--color-text-faint)" }}
        className="text-center text-[10px] mt-2"
      >
        Shift + Enter for new line · Enter to send
      </p>
    </div>
  );
}
