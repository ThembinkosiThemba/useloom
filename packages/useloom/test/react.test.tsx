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

function serve(threads: Record<string, UIMessage[]>, status = 200) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input), "http://localhost");
      requests.push(`${url.pathname}?${url.searchParams}`);
      if (status !== 200) return new Response("{}", { status });
      return Response.json({ messages: threads[url.searchParams.get("threadId") ?? ""] ?? [] });
    }),
  );
}

beforeEach(() => {
  requests = [];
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
});
