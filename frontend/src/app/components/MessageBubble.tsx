import { Message, ToolCall } from "../types";
import {
  Bot,
  User,
  Search,
  Calculator,
  BookOpen,
  Cloud,
  Clock,
  Wrench,
  Loader2,
} from "lucide-react";

interface MessageBubbleProps {
  message: Message;
  isStreaming?: boolean;
}

const TOOL_ICONS: Record<string, React.ReactNode> = {
  search: <Search className="w-3 h-3" />,
  calculator: <Calculator className="w-3 h-3" />,
  book: <BookOpen className="w-3 h-3" />,
  cloud: <Cloud className="w-3 h-3" />,
  clock: <Clock className="w-3 h-3" />,
  wrench: <Wrench className="w-3 h-3" />,
};

function ToolBadge({ tc, active = false }: { tc: ToolCall; active?: boolean }) {
  const icon = TOOL_ICONS[tc.icon] ?? TOOL_ICONS.wrench;

  // Build a short subtitle from the input args
  const subtitle = Object.values(tc.input ?? {})[0]
    ? String(Object.values(tc.input)[0]).slice(0, 40)
    : null;

  return (
    <div
      style={{
        background: active
          ? "var(--color-accent-dim)"
          : "var(--color-surface-2)",
        border: `1px solid ${active ? "var(--color-accent)" : "var(--color-border)"}`,
        color: active ? "var(--color-accent)" : "var(--color-text-muted)",
        opacity: active ? 1 : 0.85,
      }}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium transition-all duration-200"
    >
      {active ? (
        <Loader2 className="w-3 h-3 animate-spin" />
      ) : (
        <span style={{ color: "var(--color-accent)" }}>{icon}</span>
      )}
      <span>{tc.label}</span>
      {subtitle && (
        <span
          style={{ color: "var(--color-text-faint)" }}
          className="truncate max-w-[120px]"
        >
          · {subtitle}
        </span>
      )}
    </div>
  );
}

export default function MessageBubble({
  message,
  isStreaming,
}: MessageBubbleProps) {
  const isUser = message.role === "user";
  const hasTools = (message.tools?.length ?? 0) > 0;
  const hasActiveTools = (message.activeTools?.length ?? 0) > 0;

  return (
    <div className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
      {/* Avatar */}
      <div
        style={
          isUser
            ? { background: "var(--color-accent)" }
            : {
                background: "var(--color-surface)",
                border: "1px solid var(--color-border)",
              }
        }
        className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5"
      >
        {isUser ? (
          <User className="w-4 h-4 text-white" />
        ) : (
          <Bot style={{ color: "var(--color-accent)" }} className="w-4 h-4" />
        )}
      </div>

      {/* Content */}
      <div
        className={`flex flex-col gap-1.5 max-w-[78%] ${isUser ? "items-end" : "items-start"}`}
      >
        {/* Tool badges — active (running) */}
        {hasActiveTools && (
          <div className="flex flex-wrap gap-1.5">
            {message.activeTools!.map((tc, i) => (
              <ToolBadge key={i} tc={tc} active />
            ))}
          </div>
        )}

        {/* Tool badges — completed */}
        {hasTools && (
          <div className="flex flex-wrap gap-1.5">
            {message.tools!.map((tc, i) => (
              <ToolBadge key={i} tc={tc} active={false} />
            ))}
          </div>
        )}

        {/* Bubble */}
        <div
          style={
            isUser
              ? { background: "var(--color-accent)", color: "#fff" }
              : {
                  background: "var(--color-surface)",
                  border: "1px solid var(--color-border)",
                  color: "var(--color-text)",
                }
          }
          className={`px-4 py-3 text-sm leading-relaxed rounded-2xl ${isUser ? "rounded-tr-sm" : "rounded-tl-sm"}`}
        >
          {message.content || (
            <span className="flex gap-1 items-center h-4">
              <span
                style={{ background: "var(--color-accent)" }}
                className="w-1.5 h-1.5 rounded-full animate-bounce [animation-delay:0ms]"
              />
              <span
                style={{ background: "var(--color-accent)" }}
                className="w-1.5 h-1.5 rounded-full animate-bounce [animation-delay:150ms]"
              />
              <span
                style={{ background: "var(--color-accent)" }}
                className="w-1.5 h-1.5 rounded-full animate-bounce [animation-delay:300ms]"
              />
            </span>
          )}
          {isStreaming && message.content && (
            <span
              style={{ background: "var(--color-accent)" }}
              className="inline-block w-0.5 h-4 ml-0.5 animate-pulse align-middle"
            />
          )}
        </div>
      </div>
    </div>
  );
}
