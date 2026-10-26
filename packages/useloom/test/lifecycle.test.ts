import type { UIMessage } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { defineAgent, memoryStore, tool, type EndEvent, type LoomUIMessage } from "../src/index";
import { createRouteHandler } from "../src/next";
import { reply, replyWith, textReply, toolCall } from "./helpers";

const hello = (id = "m1"): UIMessage => ({ id, role: "user", parts: [{ type: "text", text: "Hello" }] });

/** A caller as the app's auth might describe them: the user and the workspace from the URL. */
type Member = { userId: string; workspaceId: string };

/** Reads the workspace from /api/w/<workspace>/agents/<name> and the user from a header, like a session cookie would. */
function memberFrom(req: Request): Member | null {
  const userId = req.headers.get("x-user");
  const workspaceId = new URL(req.url).pathname.split("/")[3];
  return userId && workspaceId ? { userId, workspaceId } : null;
}

const as = (userId: string, workspace: string, query = "", init: RequestInit = {}) =>
  new Request(`http://x/api/w/${workspace}/agents/support${query}`, {
    ...init,
    headers: { "x-user": userId, "content-type": "application/json" },
  });

const post = (userId: string, workspace: string, body: unknown) =>
  as(userId, workspace, "", { method: "POST", body: JSON.stringify(body) });

describe("thread ownership", () => {
  it("needs owner when an agent has auth and a store, and auth for owner", () => {
    expect(() => defineAgent({ model: replyWith("x"), auth: () => ({}), store: memoryStore() })).toThrow(/set owner\(user\)/);
    expect(() => defineAgent({ model: replyWith("x"), owner: () => "a" })).toThrow(/owner needs auth/);
    // A public agent (no auth) keeps threads by id alone; an agent without a store has nothing to own.
    expect(() => defineAgent({ model: replyWith("x"), store: memoryStore() })).not.toThrow();
    expect(() => defineAgent({ model: replyWith("x"), auth: () => ({}) })).not.toThrow();
  });

  it("keeps threads apart by the owner the app chooses, e.g. per workspace", async () => {
    const store = memoryStore();
    const agent = defineAgent({
      model: replyWith("Hi!"),
      store,
      auth: memberFrom,
      owner: (m) => `${m.workspaceId}:${m.userId}`,
    });

    await reply(await agent.fetch(post("ada", "acme", { id: "t1", message: hello() })));
    expect(await store.load("acme:ada/t1")).toHaveLength(2);

    // The same person in another workspace: the same thread id is a different, empty thread.
    const elsewhere = await (await agent.fetch(as("ada", "globex", "?threadId=t1"))).json();
    expect(elsewhere).toEqual({ messages: [], stored: true });
    expect((await (await agent.fetch(as("ada", "globex", "?threads"))).json()).threads).toEqual([]);
    expect((await (await agent.fetch(as("ada", "acme", "?threads"))).json()).threads).toMatchObject([{ id: "t1" }]);

    // Another person in the same workspace sees none of it, and cannot delete it.
    expect((await (await agent.fetch(as("bob", "acme", "?threadId=t1"))).json()).messages).toEqual([]);
    await agent.fetch(as("bob", "acme", "?threadId=t1", { method: "DELETE" }));
    expect(await store.load("acme:ada/t1")).toHaveLength(2);
  });

  it("answers 500 when owner returns no key", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const agent = defineAgent({ model: replyWith("x"), store: memoryStore(), auth: () => ({}), owner: () => "" });
    const res = await agent.fetch(post("ada", "acme", { id: "t1", message: hello() }));
    expect(res.status).toBe(500);
    expect((await res.json()).error).toMatch(/non-empty string/);
    error.mockRestore();
  });

  it("never lists threads of a public agent: each browser keeps its own", async () => {
    const store = memoryStore();
    const agent = defineAgent({ model: replyWith("Hi!"), store });
    await reply(await agent.fetch(post("ada", "acme", { id: "t1", message: hello() })));
    expect((await (await agent.fetch(as("bob", "acme", "?threads"))).json()).threads).toBeNull();
  });

  it("serves agents from a route with more segments than the agent name", async () => {
    const agent = defineAgent({ model: replyWith("Hi!"), auth: memberFrom });
    const { POST } = createRouteHandler({ support: agent });
    const params = Promise.resolve({ workspace: "acme", name: "support" });
    const res = await POST(post("ada", "acme", { id: "t1", messages: [hello()] }), { params });
    expect(res.status).toBe(200);
    expect((await reply(res)).parts.some((p) => p.type === "text")).toBe(true);
  });
});

describe("state and the per-request model", () => {
  it("hands state to tools, context, the model choice and hooks", async () => {
    const seen: Record<string, unknown> = {};
    const fast = replyWith("From fast.", { tool: "whoami", input: {} });
    const careful = new MockLanguageModelV4({ provider: "test", modelId: "careful", doStream: async () => textReply("careful") });
    const agent = defineAgent({
      auth: memberFrom,
      state: async (ctx) => ({ runId: `run-${ctx.threadId}`, model: (ctx.user as Member).userId === "ada" ? "fast" : "careful" }),
      model: (ctx) => (ctx.state.model === "fast" ? fast : careful),
      context: (ctx) => {
        seen.context = ctx.state.runId;
        return undefined;
      },
      tools: {
        whoami: tool({
          description: "Who am I",
          inputSchema: z.object({}),
          execute: async (_input, { context }) => {
            seen.tool = { user: context.user, state: context.state };
            return "ok";
          },
        }),
      },
      onEnd: (_event, ctx) => {
        seen.onEnd = ctx.state.runId;
      },
    });

    const message = await reply(await agent.fetch(post("ada", "acme", { id: "t9", messages: [hello()] })));
    expect(seen.tool).toEqual({ user: { userId: "ada", workspaceId: "acme" }, state: { runId: "run-t9", model: "fast" } });
    expect(seen.context).toBe("run-t9");
    expect(seen.onEnd).toBe("run-t9");
    expect(message.metadata?.model).toBe("mock-provider:mock-model-id");

    const other = await reply(await agent.fetch(post("bob", "acme", { id: "t9", messages: [hello()] })));
    expect(other.metadata?.model).toBe("test:careful");
  });

  it("answers with a Response that state throws, without calling onEnd", async () => {
    const onEnd = vi.fn();
    const agent = defineAgent({
      model: replyWith("x"),
      state: () => {
        throw new Response("Workspace suspended", { status: 403 });
      },
      onEnd,
    });
    const res = await agent.fetch(post("ada", "acme", { id: "t1", messages: [hello()] }));
    expect(res.status).toBe(403);
    expect(onEnd).not.toHaveBeenCalled();
  });

  it("never runs state for a request it refuses", async () => {
    const state = vi.fn(() => ({}));
    const agent = defineAgent({ model: replyWith("x"), state, attachments: false });
    const withFile: UIMessage = { id: "m1", role: "user", parts: [{ type: "file", mediaType: "text/plain", url: "data:text/plain;base64,aGk=" }] };
    expect((await agent.fetch(post("ada", "acme", { id: "t1", messages: [withFile] }))).status).toBe(400);
    expect(state).not.toHaveBeenCalled();
  });
});

describe("lifecycle hooks", () => {
  it("reports steps, tool calls and the end, with the request's context", async () => {
    const events: string[] = [];
    let end: EndEvent | undefined;
    const agent = defineAgent({
      model: new MockLanguageModelV4({ doStream: [toolCall("lookup", { id: "42" }), textReply("Shipped.")] }),
      state: () => ({ runId: "r1" }),
      tools: {
        lookup: tool({ description: "Look up", inputSchema: z.object({ id: z.string() }), execute: async () => "shipped" }),
      },
      onStepEnd: (step, ctx) => void events.push(`step ${step.finishReason} ${ctx.state.runId}`),
      onToolExecutionStart: (e, ctx) => void events.push(`start ${e.toolCall.toolName} ${ctx.state.runId}`),
      onToolExecutionEnd: (e, ctx) => void events.push(`end ${e.toolOutput.type} ${ctx.state.runId}`),
      onEnd: (event, ctx) => {
        end = event;
        events.push(`done ${event.status} ${ctx.state.runId}`);
      },
    });

    await reply(await agent.fetch(post("ada", "acme", { id: "t1", messages: [hello()] })));
    expect(events).toEqual(["start lookup r1", "end tool-result r1", "step tool-calls r1", "step stop r1", "done completed r1"]);
    expect(end?.message?.role).toBe("assistant");
    expect(end?.messages).toHaveLength(2);
  });

  it("calls onError and onEnd once when the model fails, showing the user onError's message", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const onEnd = vi.fn();
    const onError = vi.fn(() => "The model is unavailable. Try again.");
    const agent = defineAgent({
      model: new MockLanguageModelV4({
        doStream: async () => {
          throw new Error("provider down");
        },
      }),
      state: () => ({ runId: "r2" }),
      onError,
      onEnd,
    });
    const body = await (await agent.fetch(post("ada", "acme", { id: "t1", messages: [hello()] }))).text();
    expect(body).toContain("The model is unavailable. Try again.");
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: "provider down" }), expect.objectContaining({ state: { runId: "r2" } }));
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onEnd.mock.calls[0][0]).toMatchObject({ status: "failed" });
    error.mockRestore();
  });

  it("calls onEnd when the model function throws, and answers 500", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const onEnd = vi.fn();
    const agent = defineAgent({
      model: () => {
        throw new Error("no model for this plan");
      },
      onEnd,
    });
    const res = await agent.fetch(post("ada", "acme", { id: "t1", messages: [hello()] }));
    expect(res.status).toBe(500);
    expect(onEnd.mock.calls[0][0]).toMatchObject({ status: "failed", error: expect.objectContaining({ message: "no model for this plan" }) });
    error.mockRestore();
  });

  it("logs a hook that throws, and still replies", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const agent = defineAgent({
      model: replyWith("Still here."),
      onStepEnd: () => {
        throw new Error("tracing is down");
      },
      onEnd: () => {
        throw new Error("run table is down");
      },
    });
    const message = await reply(await agent.fetch(post("ada", "acme", { id: "t1", messages: [hello()] })));
    expect(message.parts).toContainEqual(expect.objectContaining({ type: "text", text: "Still here." }));
    expect(error).toHaveBeenCalledWith("loom: onEnd threw", expect.any(Error));
    error.mockRestore();
  });
});

describe("agent.run", () => {
  function workspaceAgent() {
    const store = memoryStore();
    const refund = vi.fn(async () => ({ refunded: true }));
    const agent = defineAgent({
      model: replyWith("Here is your briefing."),
      store,
      auth: memberFrom,
      owner: (m) => `${m.workspaceId}:${m.userId}`,
      tools: {
        refund: tool({ description: "Refund", inputSchema: z.object({}), execute: refund }),
      },
      access: { refund: (user) => (user as Member).userId === "admin" },
    });
    return { agent, store };
  }

  it("runs as a user without a request, and saves to their thread", async () => {
    const { agent, store } = workspaceAgent();
    const result = await agent.run({ user: { userId: "ada", workspaceId: "acme" }, threadId: "brief", message: "Brief me." });
    expect(result).toMatchObject({ threadId: "brief", status: "completed", text: "Here is your briefing." });
    expect(result.messages).toHaveLength(2);
    expect(await store.load("acme:ada/brief")).toHaveLength(2);

    // The person sees it in their thread list, as if they had asked.
    const listed = await (await agent.fetch(as("ada", "acme", "?threads"))).json();
    expect(listed.threads).toMatchObject([{ id: "brief", title: "Brief me." }]);
  });

  it("adds to an existing thread, and keeps the message the app sends, metadata and all", async () => {
    const { agent, store } = workspaceAgent();
    const user = { userId: "ada", workspaceId: "acme" };
    const first = await agent.run({ user, message: "Start the export." });
    await agent.run({
      user,
      threadId: first.threadId,
      message: { id: "", role: "user", parts: [{ type: "text", text: "The export finished." }], metadata: { source: "job" } },
    });
    const thread = (await store.load(`acme:ada/${first.threadId}`)) as LoomUIMessage[];
    expect(thread).toHaveLength(4);
    expect(thread[2]).toMatchObject({ role: "user", metadata: { source: "job" } });
    expect(thread[2].id).not.toBe("");
  });

  it("needs a user when the agent has auth, and checks the thread id", async () => {
    const { agent } = workspaceAgent();
    await expect(agent.run({ message: "Hi" })).rejects.toThrow(/needs the user/);
    await expect(agent.run({ user: { userId: "a", workspaceId: "b" }, threadId: "a/b", message: "Hi" })).rejects.toThrow(/invalid threadId/);
  });

  it("applies access as for a chat", async () => {
    const seen: string[][] = [];
    const model = new MockLanguageModelV4({
      doStream: async (call) => {
        seen.push((call.tools ?? []).map((t) => t.name));
        return textReply("ok");
      },
    });
    const agent = defineAgent({
      model,
      tools: { refund: tool({ description: "Refund", inputSchema: z.object({}), execute: async () => "ok" }) },
      access: { refund: (user) => (user as { role?: string } | null)?.role === "admin" },
    });
    await agent.run({ user: { role: "member" }, message: "Refund" });
    await agent.run({ user: { role: "admin" }, message: "Refund" });
    expect(seen).toEqual([[], ["refund"]]);
  });

  it("throws when the reply fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const agent = defineAgent({
      model: new MockLanguageModelV4({
        doStream: async () => {
          throw new Error("provider down");
        },
      }),
    });
    await expect(agent.run({ message: "Hi" })).rejects.toThrow("provider down");
    error.mockRestore();
  });
});
