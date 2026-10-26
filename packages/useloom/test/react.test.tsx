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

/** Fakes an agent endpoint. `listed` is what `?threads` returns; null means the server keeps no list. */
function serve(threads: Record<string, UIMessage[]>, status = 200, listed: unknown[] | null = null) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST") {
        const body = JSON.parse(String(init.body));
        posts.push(body);
        const sent = body.message ?? body.messages.at(-1);
        // A new user message gets a text reply. A continuation like Loom's: the approved tool ran,
        // so its call completes.
        const chunks =
          sent.role === "user"
            ? [
                { type: "start", messageId: "reply" },
                { type: "text-start", id: "t" },
                { type: "text-delta", id: "t", delta: "On its way." },
                { type: "text-end", id: "t" },
                { type: "finish" },
              ]
            : [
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
      if (init?.method === "DELETE") {
        requests.push(`DELETE ${url.pathname}?${url.searchParams}`);
        return new Response(null, { status: 204 });
      }
      requests.push(`${url.pathname}?${url.searchParams}`);
      if (url.searchParams.has("threads")) {
        return Response.json({ threads: listed });
      }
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

  it("lists the server's threads and opens one", async () => {
    const listed = [{ id: "thread-b", title: "Refund order 42", updatedAt: 2 }];
    serve({ "thread-b": saved }, 200, listed);
    const { result } = renderHook(() => useAgent("support", { listThreads: true }));

    await waitFor(() => expect(result.current.threads).toEqual(listed));
    act(() => result.current.openThread("thread-b"));
    expect(result.current.threadId).toBe("thread-b");
    await waitFor(() => expect(result.current.messages).toEqual(saved));
  });

  it("lists the threads this browser started when the server cannot list", async () => {
    serve({}, 200, null);
    const { result } = renderHook(() => useAgent("support", { listThreads: true }));
    await waitFor(() => expect(result.current.isLoadingHistory).toBe(false));
    expect(result.current.threads).toEqual([]);

    await act(async () => {
      await result.current.sendMessage({ text: "Where is my order?" });
    });
    await waitFor(() => expect(result.current.threads).toHaveLength(1));
    expect(result.current.threads[0]).toMatchObject({ id: result.current.threadId, title: "Where is my order?" });
  });

  it("deletes a thread, and starts a new one when it was the open one", async () => {
    localStorage.setItem("loom:thread:support", "thread-a");
    serve({ "thread-a": saved }, 200, []);
    const { result } = renderHook(() => useAgent("support", { listThreads: true }));
    await waitFor(() => expect(result.current.messages).toEqual(saved));

    await act(async () => {
      await result.current.deleteThread("thread-a");
    });
    expect(requests).toContain("DELETE /api/agents/support?threadId=thread-a");
    expect(result.current.threadId).not.toBe("thread-a");
  });

  it("does not request the thread list unless asked", async () => {
    serve({}, 200, []);
    const { result } = renderHook(() => useAgent("support"));
    await waitFor(() => expect(result.current.isLoadingHistory).toBe(false));
    expect(requests.some((r) => r.includes("threads"))).toBe(false);
  });
});

describe("useAgent scopes", () => {
  it("remembers a thread per endpoint, so each workspace resumes its own", async () => {
    serve({ "thread-a": saved, "thread-b": [] });
    localStorage.setItem("loom:thread:/api/w/acme/agents/support", "thread-a");
    localStorage.setItem("loom:thread:/api/w/globex/agents/support", "thread-b");
    const { result, rerender } = renderHook(({ api }) => useAgent("support", { api }), {
      initialProps: { api: "/api/w/acme/agents/support" },
    });
    await waitFor(() => expect(result.current.messages).toHaveLength(2));
    expect(result.current.threadId).toBe("thread-a");

    rerender({ api: "/api/w/globex/agents/support" });
    await waitFor(() => expect(result.current.threadId).toBe("thread-b"));
    expect(requests).toContain("/api/w/globex/agents/support?threadId=thread-b");
    // The default endpoint keeps its own key.
    expect(localStorage.getItem("loom:thread:support")).toBeNull();
  });

  it("sends its headers with every request", async () => {
    const sent: Record<string, string | null> = {};
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(String(input), "http://localhost");
        const key = init?.method === "POST" ? "chat" : [...url.searchParams.keys()][0];
        sent[key] = new Headers(init?.headers).get("x-workspace");
        if (init?.method === "POST") {
          const sse = [{ type: "start" }, { type: "finish" }].map((c) => `data: ${JSON.stringify(c)}\n\n`).join("");
          return new Response(sse + "data: [DONE]\n\n", {
            headers: { "content-type": "text/event-stream", "x-vercel-ai-ui-message-stream": "v1" },
          });
        }
        if (url.searchParams.has("config")) return Response.json({ commands: [], mentions: true, transcription: false, attachments: false });
        if (url.searchParams.has("mentions")) return Response.json({ mentions: [] });
        if (url.searchParams.has("threads")) return Response.json({ threads: [] });
        return Response.json({ messages: [], stored: true });
      }),
    );
    const { result } = renderHook(() =>
      useAgent("support", { headers: { "x-workspace": "acme" }, listThreads: true, composer: true }),
    );
    await waitFor(() => expect(result.current.isLoadingHistory).toBe(false));
    await act(() => result.current.searchMentions("A"));
    await act(() => result.current.sendMessage({ text: "Hi" }));
    await act(() => result.current.deleteThread("old"));
    await waitFor(() => expect(sent.config).toBe("acme"));
    expect(sent).toMatchObject({ threadId: "acme", threads: "acme", config: "acme", mentions: "acme", chat: "acme" });
  });
});
