export interface ToolCall {
  tool: string;
  label: string;
  icon: string;
  input: Record<string, string>;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: Date;
  tools?: ToolCall[]; // tools used to generate this message
  activeTools?: ToolCall[]; // tools currently running (streaming only)
}

export interface Thread {
  id: string;
  title: string;
  createdAt: Date;
  lastMessage?: string;
}
