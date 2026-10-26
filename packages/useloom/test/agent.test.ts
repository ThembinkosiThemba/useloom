import { tool as aiTool, type UIMessage } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createAgentHandler, defineAgent, memoryStore, tool } from "../src/index";
import { createRouteHandler } from "../src/next";
import { createRouteHandler as createTanStackHandler } from "../src/tanstack";
import { textReply, toolCall } from "./helpers";

const userMessage = (text: string): UIMessage => ({
  id: "m1",
  role: "user",
  parts: [{ type: "text", text }],
});

function chat(body: unknown, init: RequestInit = {}) {
  return new Request("http://test/api/agents/support", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    ...init,
  });
}

describe("defineAgent", () => {
  it("rejects model strings instead of routing them implicitly", () => {
    expect(() => defineAgent({ model: "anthropic/claude" as never })).toThrow(/model instance/);
  });

  it("streams a reply and runs tools with the request context", async () => {
    const execute = vi.fn(async ({ id }: { id: string }) => ({ id, status: "shipped" }));
    const agent = defineAgent({
      model: new MockLanguageModelV4({
        doStream: [toolCall("lookupOrder", { id: "42" }), textReply("Order 42 has shipped.")],
      }),
      instructions: "You are a support agent.",
      tools: {
        lookupOrder: tool({
          description: "Look up an order",
          inputSchema: z.object({ id: z.string() }),
          execute,
        }),
      },
    });

    const res = await agent.fetch(chat({ id: "thread-1", messages: [userMessage("Where is 42?")] }));
    expect(res.status).toBe(200);
    const body = await res.text();

    expect(body).toContain("Order 42 has shipped.");
    expect(execute).toHaveBeenCalledOnce();
    const [input, { context }] = execute.mock.calls[0] as unknown as [
      unknown,
      { context: { threadId: string; user: unknown; request: Request } },
    ];
    expect(input).toEqual({ id: "42" });
    expect(context.threadId).toBe("thread-1");
    expect(context.user).toBeNull();
    expect(context.request).toBeInstanceOf(Request);
  });

  it("runs plain AI SDK tools next to Loom tools, with the caller as context", async () => {
    const seen: unknown[] = [];
    const agent = defineAgent({
      model: new MockLanguageModelV4({
        doStream: [toolCall("weather", { city: "Paris" }), textReply("Sunny.")],
      }),
      auth: () => ({ id: "ada" }),
      tools: {
        weather: aiTool({
          description: "Weather for a city",
          inputSchema: z.object({ city: z.string() }),
          execute: async ({ city }, { context }) => {
            seen.push(context);
            return { city, sky: "sunny" };
          },
        }),
        // A provider-defined tool (e.g. a provider's web search) is passed through untouched.
        search: { type: "provider", id: "test.search", args: {}, inputSchema: z.object({}) } as never,
      },
    });

    const res = await agent.fetch(chat({ id: "t", messages: [userMessage("Weather in Paris?")] }));
    expect(await res.text()).toContain("Sunny.");
    expect(seen).toEqual([expect.objectContaining({ user: { id: "ada" }, threadId: "t" })]);
  });

  it("persists threads per user and serves them back", async () => {
    const store = memoryStore();
    const agent = defineAgent({
      model: new MockLanguageModelV4({ doStream: async () => textReply("Hi!") }),
      store,
      auth: (req) => {
        const id = req.headers.get("x-user");
        return id ? { id } : null;
      },
      owner: (user) => String(user.id),
    });

    const res = await agent.fetch(
      chat({ id: "t1", messages: [userMessage("Hello")] }, { headers: { "x-user": "ada" } }),
    );
    await res.text();

    const mine = await agent.fetch(
      new Request("http://test/?threadId=t1", { headers: { "x-user": "ada" } }),
    );
    const { messages } = (await mine.json()) as { messages: UIMessage[] };
    expect(messages.map((m) => m.role)).toEqual(["user", "assistant"]);

    const theirs = await agent.fetch(
      new Request("http://test/?threadId=t1", { headers: { "x-user": "bob" } }),
    );
    expect(((await theirs.json()) as { messages: UIMessage[] }).messages).toEqual([]);
  });

  it("returns 401 when auth rejects, and 400 for malformed bodies", async () => {
    const model = new MockLanguageModelV4({ doStream: async () => textReply("x") });
    const guarded = defineAgent({ model, auth: () => null });
    expect((await guarded.fetch(chat({ id: "t", messages: [] }))).status).toBe(401);

    const open = defineAgent({ model });
    expect((await open.fetch(chat({ messages: "nope" }))).status).toBe(400);
    expect((await open.fetch(chat({ id: "t", messages: [{ role: "bogus" }] }))).status).toBe(400);
    expect((await open.fetch(new Request("http://test/", { method: "PUT" }))).status).toBe(405);
  });
});

describe("without a store", () => {
  it("answers history and thread-list requests without error statuses", async () => {
    const agent = defineAgent({ model: new MockLanguageModelV4({ doStream: async () => textReply("x") }) });
    const thread = await agent.fetch(new Request("http://test/?threadId=t1"));
    expect(thread.status).toBe(200);
    expect(await thread.json()).toEqual({ messages: [], stored: false });
    const threads = await agent.fetch(new Request("http://test/?threads"));
    expect(threads.status).toBe(200);
    expect(await threads.json()).toEqual({ threads: null });
  });
});

describe("createRouteHandler", () => {
  it("dispatches by agent name and 404s on unknown names", async () => {
    const support = defineAgent({
      model: new MockLanguageModelV4({ doStream: async () => textReply("routed") }),
    });
    const { POST } = createRouteHandler({ support });

    const hit = await POST(chat({ id: "t", messages: [userMessage("hi")] }), {
      params: Promise.resolve({ name: "support" }),
    });
    expect(await hit.text()).toContain("routed");

    const miss = await POST(chat({ id: "t", messages: [] }), {
      params: Promise.resolve({ name: "toString" }),
    });
    expect(miss.status).toBe(404);
  });
});

describe("createAgentHandler", () => {
  it("serves the named agent and 404s on unknown names", async () => {
    const support = defineAgent({
      model: new MockLanguageModelV4({ doStream: async () => textReply("routed") }),
    });
    const handle = createAgentHandler({ support });

    const hit = await handle(chat({ id: "t", messages: [userMessage("hi")] }), "support");
    expect(await hit.text()).toContain("routed");

    const miss = await handle(chat({ id: "t", messages: [] }), "constructor");
    expect(miss.status).toBe(404);
  });
});

describe("TanStack Start createRouteHandler", () => {
  it("serves agents from a server route's handler context", async () => {
    const support = defineAgent({
      model: new MockLanguageModelV4({ doStream: async () => textReply("routed") }),
    });
    const handlers = createTanStackHandler({ support });
    expect(Object.keys(handlers)).toEqual(["GET", "POST", "DELETE"]);

    const request = chat({ id: "t", messages: [userMessage("hi")] });
    const hit = await handlers.POST({ request, params: { name: "support" } });
    expect(await hit.text()).toContain("routed");

    const miss = await handlers.POST({ request: chat({ id: "t", messages: [] }), params: { name: "nope" } });
    expect(miss.status).toBe(404);
  });
});
