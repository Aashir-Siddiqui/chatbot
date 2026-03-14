from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from langgraph.graph import StateGraph, START, END
from langgraph.prebuilt import ToolNode, tools_condition
from langgraph.checkpoint.sqlite.aio import AsyncSqliteSaver
from langgraph.graph.message import add_messages
from langchain_groq import ChatGroq
from langchain_core.messages import BaseMessage, HumanMessage, AIMessage, ToolMessage
from langchain_community.tools import DuckDuckGoSearchRun, WikipediaQueryRun
from langchain_community.utilities import WikipediaAPIWrapper
from typing import TypedDict, Annotated, AsyncIterator
from dotenv import load_dotenv
from contextlib import asynccontextmanager
import json, asyncio, aiosqlite

load_dotenv()
DB_PATH = "chatbot.db"

# ── LLM ──────────────────────────────────────────────────────────
llm = ChatGroq(model="openai/gpt-oss-120b", temperature=0, max_tokens=2048)

# ── Tools ────────────────────────────────────────────────────────
search_tool = DuckDuckGoSearchRun()
wiki_tool   = WikipediaQueryRun(api_wrapper=WikipediaAPIWrapper(top_k_results=2, doc_content_chars_max=1500))

tools          = [search_tool, wiki_tool]
llm_with_tools = llm.bind_tools(tools)

TOOL_META = {
    "duckduckgo_search": {"label": "Web Search", "icon": "search"},
    "wikipedia":         {"label": "Wikipedia",  "icon": "book"},
}

# ── State ─────────────────────────────────────────────────────────
class ChatState(TypedDict):
    messages: Annotated[list[BaseMessage], add_messages]

# ── Nodes ─────────────────────────────────────────────────────────
def chat_node(state: ChatState):
    return {"messages": [llm_with_tools.invoke(state["messages"])]}

tool_node = ToolNode(tools)

# ── Graph ─────────────────────────────────────────────────────────
chatbot = None

def build_graph(checkpointer):
    g = StateGraph(ChatState)
    g.add_node("chat_node", chat_node)
    g.add_node("tools", tool_node)
    g.add_edge(START, "chat_node")
    g.add_conditional_edges("chat_node", tools_condition)
    g.add_edge("tools", "chat_node")
    return g.compile(checkpointer=checkpointer)

# ── App ───────────────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    global chatbot
    async with AsyncSqliteSaver.from_conn_string(DB_PATH) as checkpointer:
        chatbot = build_graph(checkpointer)
        yield

app = FastAPI(title="Chatbot API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001",
                   "http://127.0.0.1:3000", "http://127.0.0.1:3001"],
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"],
)

class ChatRequest(BaseModel):
    message:   str
    thread_id: str = "default"

# ── Streaming ────────────────────────────────────────────────────
async def stream_response(message: str, thread_id: str) -> AsyncIterator[str]:
    config = {"configurable": {"thread_id": thread_id}}
    try:
        async for event in chatbot.astream(
            {"messages": [HumanMessage(content=message)]},
            config=config,
            stream_mode="updates",
        ):
            for node_name, node_state in event.items():
                msgs = node_state.get("messages", [])

                if node_name == "chat_node":
                    for msg in msgs:
                        if isinstance(msg, AIMessage) and getattr(msg, "tool_calls", None):
                            # tool_start events
                            for tc in msg.tool_calls:
                                name  = tc.get("name", "")
                                args  = tc.get("args", {})
                                # extract clean query string from args
                                query = args.get("query", args.get("__arg1", str(args)))
                                meta  = TOOL_META.get(name, {"label": name, "icon": "search"})
                                yield f"data: {json.dumps({'type':'tool_start','tool':name,'label':meta['label'],'icon':meta['icon'],'input':{'query': query}})}\n\n"

                        elif isinstance(msg, AIMessage) and msg.content and not getattr(msg, "tool_calls", None):
                            # stream final answer token by token
                            for i in range(0, len(msg.content), 5):
                                yield f"data: {json.dumps({'type':'token','token':msg.content[i:i+5]})}\n\n"
                                await asyncio.sleep(0.008)

                if node_name == "tools":
                    for msg in msgs:
                        if isinstance(msg, ToolMessage):
                            meta = TOOL_META.get(msg.name, {"label": msg.name, "icon": "search"})
                            yield f"data: {json.dumps({'type':'tool_end','tool':msg.name,'label':meta['label']})}\n\n"

        yield "data: [DONE]\n\n"

    except Exception as e:
        print(f"Stream error: {e}")
        yield f"data: {json.dumps({'type':'token','token':'Sorry, something went wrong. Please try again.'})}\n\n"
        yield "data: [DONE]\n\n"


# ── Routes ───────────────────────────────────────────────────────
@app.get("/health")
async def health():
    return {"status": "ok"}

@app.post("/chat/stream")
async def chat_stream(req: ChatRequest):
    return StreamingResponse(
        stream_response(req.message, req.thread_id),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )

@app.get("/history/{thread_id}")
async def get_history(thread_id: str):
    try:
        config = {"configurable": {"thread_id": thread_id}}
        state  = await chatbot.aget_state(config)
        msgs   = []
        if state and state.values.get("messages"):
            for msg in state.values["messages"]:
                if isinstance(msg, HumanMessage):
                    msgs.append({"role": "user", "content": msg.content, "tools": []})
                elif isinstance(msg, AIMessage) and msg.content:
                    tools_used = []
                    for tc in (getattr(msg, "tool_calls", None) or []):
                        name  = tc.get("name", "")
                        args  = tc.get("args", {})
                        query = args.get("query", args.get("__arg1", str(args)))
                        meta  = TOOL_META.get(name, {"label": name, "icon": "search"})
                        tools_used.append({"tool": name, "label": meta["label"], "icon": meta["icon"], "input": {"query": query}})
                    msgs.append({"role": "assistant", "content": msg.content, "tools": tools_used})
        return {"messages": msgs, "thread_id": thread_id}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/threads")
async def list_threads():
    try:
        threads = []
        async with aiosqlite.connect(DB_PATH) as db:
            async with db.execute(
                "SELECT DISTINCT thread_id FROM checkpoints ORDER BY thread_id"
            ) as cur:
                rows = await cur.fetchall()

            for (tid,) in rows:
                title, created_at = "Chat", None
                try:
                    async with db.execute(
                        "SELECT checkpoint, ts FROM checkpoints WHERE thread_id=? ORDER BY checkpoint_id ASC LIMIT 5",
                        (tid,)
                    ) as c2:
                        cp_rows = await c2.fetchall()
                    for cp_blob, ts in cp_rows:
                        if not created_at:
                            created_at = ts
                        try:
                            cp = json.loads(cp_blob if isinstance(cp_blob, str) else cp_blob.decode())
                            for m in cp.get("channel_values", {}).get("messages", []):
                                if isinstance(m, dict) and m.get("type") in ("human", "HumanMessage") and m.get("content"):
                                    c = m["content"]
                                    title = c[:50] + ("…" if len(c) > 50 else "")
                                    break
                            if title != "Chat":
                                break
                        except Exception:
                            continue
                except Exception:
                    pass
                threads.append({"id": tid, "title": title, "createdAt": created_at or ""})

        # newest first
        threads.sort(key=lambda x: x["createdAt"], reverse=True)
        return {"threads": threads}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))