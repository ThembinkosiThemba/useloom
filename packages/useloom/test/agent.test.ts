import type { UIMessage } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { defineAgent, memoryStore, tool } from "../src/index";
import { createRouteHandler } from "../src/next";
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
    const run = vi.fn(async ({ id }: { id: string }) => ({ id, status: "shipped" }));
    const agent = defineAgent({
      model: new MockLanguageModelV4({
        doStream: [toolCall("lookupOrder", { id: "42" }), textReply("Order 42 has shipped.")],
      }),
      instructions: "You are a support agent.",
      tools: {
        lookupOrder: tool({
          description: "Look up an order",
          input: z.object({ id: z.string() }),
          run,
        }),
      },
    });

    const res = await agent.fetch(chat({ id: "thread-1", messages: [userMessage("Where is 42?")] }));
    expect(res.status).toBe(200);
    const body = await res.text();

    expect(body).toContain("Order 42 has shipped.");
    expect(run).toHaveBeenCalledOnce();
    const [input, ctx] = run.mock.calls[0] as unknown as [unknown, { threadId: string; user: unknown }];
    expect(input).toEqual({ id: "42" });
    expect(ctx.threadId).toBe("thread-1");
    expect(ctx.user).toBeNull();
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
