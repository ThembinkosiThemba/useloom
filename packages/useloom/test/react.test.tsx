// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import type { UIMessage } from "ai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAgent } from "../src/react";

const saved: UIMessage[] = [
  { id: "1", role: "user", parts: [{ type: "text", text: "Where is A-1001?" }] },
  { id: "2", role: "assistant", parts: [{ type: "text", text: "It shipped." }] },
];

let requests: string[];
let posts: { id: string; message?: any; messages?: any[] }[];

function serve(threads: Record<string, UIMessage[]>, status = 200) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST") {
        posts.push(JSON.parse(String(init.body)));
        // A continuation like Loom's: the approved tool ran, so its call completes.
        const chunks = [
          { type: "start", messageId: "2" },
          { type: "tool-output-available", toolCallId: "call-1", output: { refunded: "42" } },
          { type: "finish" },
        ];
        const sse = [...chunks.map((c) => JSON.stringify(c)), "[DONE]"].map((c) => `data: ${c}\n\n`).join("");
        return new Response(sse, {
          headers: { "content-type": "text/event-stream", "x-vercel-ai-ui-message-stream": "v1" },
        });
      }
      const url = new URL(String(input), "http://localhost");
      requests.push(`${url.pathname}?${url.searchParams}`);
      if (status !== 200) return new Response("{}", { status });
      return Response.json({ messages: threads[url.searchParams.get("threadId") ?? ""] ?? [] });
    }),
  );
}

beforeEach(() => {
  requests = [];
  posts = [];
  localStorage.clear();
});
afterEach(() => vi.unstubAllGlobals());

describe("useAgent", () => {
  it("resumes the remembered thread after a refresh", async () => {
    localStorage.setItem("loom:thread:support", "thread-a");
    serve({ "thread-a": saved });

    const { result } = renderHook(() => useAgent("support"));

    expect(result.current.threadId).toBe("thread-a");
    await waitFor(() => expect(result.current.isLoadingHistory).toBe(false));
    expect(result.current.messages).toEqual(saved);
    expect(requests).toEqual(["/api/agents/support?threadId=thread-a"]);
  });

  it("gives a first-time visitor a new, remembered thread", async () => {
    serve({});
    const { result } = renderHook(() => useAgent("support"));
    await waitFor(() => expect(result.current.isLoadingHistory).toBe(false));

    expect(result.current.threadId).toMatch(/^[0-9a-f]{32}$/);
    expect(localStorage.getItem("loom:thread:support")).toBe(result.current.threadId);
    expect(result.current.messages).toEqual([]);
  });

  it("starts over with newThread()", async () => {
    localStorage.setItem("loom:thread:support", "thread-a");
    serve({ "thread-a": saved });
    const { result } = renderHook(() => useAgent("support"));
    await waitFor(() => expect(result.current.messages).toHaveLength(2));

    act(() => result.current.newThread());

    await waitFor(() => expect(result.current.isLoadingHistory).toBe(false));
    expect(result.current.threadId).not.toBe("thread-a");
    expect(result.current.messages).toEqual([]);
    expect(localStorage.getItem("loom:thread:support")).toBe(result.current.threadId);
  });

  it("treats an agent without a store as an empty thread", async () => {
    serve({}, 404);
    const { result } = renderHook(() => useAgent("concierge"));
    await waitFor(() => expect(result.current.isLoadingHistory).toBe(false));
    expect(result.current.messages).toEqual([]);
    expect(result.current.error).toBeUndefined();
  });

  it("uses a given thread id without touching storage", async () => {
    serve({ fixed: saved });
    const { result } = renderHook(() => useAgent("support", { threadId: "fixed", api: "/agents/support" }));
    await waitFor(() => expect(result.current.messages).toHaveLength(2));
    expect(requests).toEqual(["/agents/support?threadId=fixed"]);
    expect(localStorage.getItem("loom:thread:support")).toBeNull();
  });

  it("lists pending approvals and continues the conversation once one is answered", async () => {
    const waiting = {
      id: "2",
      role: "assistant",
      parts: [
        {
          type: "tool-refund",
          toolCallId: "call-1",
          state: "approval-requested",
          input: { orderId: "42" },
          approval: { id: "approval-1" },
        },
      ],
    } as unknown as UIMessage;
    localStorage.setItem("loom:thread:support", "thread-b");
    serve({ "thread-b": [saved[0], waiting] });

    const { result } = renderHook(() => useAgent("support"));
    await waitFor(() => expect(result.current.pendingApprovals).toHaveLength(1));
    expect(result.current.pendingApprovals[0]).toEqual({
      approvalId: "approval-1",
      toolCallId: "call-1",
      toolName: "refund",
      input: { orderId: "42" },
    });

    await act(async () => {
      await result.current.approve("approval-1");
    });

    await waitFor(() => expect(result.current.pendingApprovals).toHaveLength(0));
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(posts).toHaveLength(1);
    // The agent stores threads, so only the answered message is sent.
    expect(posts[0].messages).toBeUndefined();
    const sentPart = posts[0].message.parts[0];
    expect(sentPart.state).toBe("approval-responded");
    expect(sentPart.approval).toMatchObject({ id: "approval-1", approved: true });
    expect(posts[0].id).toBe("thread-b");
  });

  it("sends the whole conversation when the agent has no store", async () => {
    serve({}, 404);
    const { result } = renderHook(() => useAgent("support"));
    await waitFor(() => expect(result.current.isLoadingHistory).toBe(false));

    await act(async () => {
      await result.current.sendMessage({ text: "Hello" });
    });

    expect(posts[0].message).toBeUndefined();
    expect(posts[0].messages).toHaveLength(1);
    expect(posts[0].messages![0].parts[0]).toMatchObject({ type: "text", text: "Hello" });
  });

  it("adds up token usage across the thread", async () => {
    const withUsage = (id: string, total: number) =>
      ({
        id,
        role: "assistant",
        parts: [{ type: "text", text: "ok" }],
        metadata: { usage: { inputTokens: total - 1, outputTokens: 1, totalTokens: total } },
      }) as UIMessage;
    localStorage.setItem("loom:thread:support", "thread-c");
    serve({ "thread-c": [saved[0], withUsage("a", 10), withUsage("b", 5)] });

    const { result } = renderHook(() => useAgent("support"));
    await waitFor(() => expect(result.current.messages).toHaveLength(3));
    expect(result.current.usage).toEqual({ inputTokens: 13, outputTokens: 2, totalTokens: 15 });
  });
});
