import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { defineAgent, fromFolder, tool, type LoomUIMessage } from "../src/index";
import { reply, replyWith, textReply, toolCall } from "./helpers";

const user: LoomUIMessage = { id: "u1", role: "user", parts: [{ type: "text", text: "Refund order 42" }] };

function post(agent: ReturnType<typeof defineAgent>, init: { role?: string; context?: unknown } = {}) {
  return agent.fetch(
    new Request("http://x/", {
      method: "POST",
      headers: { "x-role": init.role ?? "member" },
      body: JSON.stringify({ id: "t1", messages: [user], ...(init.context !== undefined && { context: init.context }) }),
    }),
  );
}

const auth = (req: Request) => ({ id: "u1", role: req.headers.get("x-role") }) as never;
const secret = "test-secret-test-secret-test-secret";
const names = (model: MockLanguageModelV4, call = 0) => model.doStreamCalls[call].tools?.map((t) => t.name).sort();

describe("rules on the tool", () => {
  it("asks for approval when the tool's own rule says so, typed by its input", async () => {
    const run = vi.fn(async () => ({ refunded: true }));
    const refund = tool({
      description: "Refund an order",
      inputSchema: z.object({ orderId: z.string(), amount: z.number() }),
      approval: (input) => input.amount > 100,
      execute: run,
    });
    const large = defineAgent({
      model: replyWith("Done.", { tool: "refund", input: { orderId: "42", amount: 500 } }),
      tools: { refund },
      approvalSecret: secret,
    });
    const first = await reply(await post(large));
    expect((first.parts.find((p: any) => p.type === "tool-refund") as any).state).toBe("approval-requested");
    expect(run).not.toHaveBeenCalled();

    const small = defineAgent({
      model: replyWith("Done.", { tool: "refund", input: { orderId: "42", amount: 20 } }),
      tools: { refund },
      approvalSecret: secret,
    });
    await (await post(small)).text();
    expect(run).toHaveBeenCalledOnce();
  });

  it("lets the agent's approval setting override the tool's", async () => {
    const run = vi.fn(async () => ({ refunded: true }));
    const refund = tool({ description: "Refund", inputSchema: z.object({ orderId: z.string() }), approval: true, execute: run });
    const agent = defineAgent({
      model: replyWith("Done.", { tool: "refund", input: { orderId: "42" } }),
      tools: { refund },
      approval: { refund: false },
    });
    await (await post(agent)).text();
    expect(run).toHaveBeenCalledOnce();
  });

  it("leaves a tool out for callers its access rule refuses, unless the agent overrides it", async () => {
    const refund = tool({
      description: "Refund",
      inputSchema: z.object({ orderId: z.string() }),
      access: (caller) => (caller as unknown as { role: string }).role === "admin",
      execute: async () => ({}),
    });
    const lookup = tool({ description: "Look up", inputSchema: z.object({}), execute: async () => ({}) });

    const strict = new MockLanguageModelV4({ doStream: async () => textReply("ok") });
    const agent = defineAgent({ model: strict, auth, tools: { refund, lookup } });
    await (await post(agent, { role: "member" })).text();
    await (await post(agent, { role: "admin" })).text();
    expect(names(strict, 0)).toEqual(["lookup"]);
    expect(names(strict, 1)).toEqual(["lookup", "refund"]);

    const open = new MockLanguageModelV4({ doStream: async () => textReply("ok") });
    const relaxed = defineAgent({ model: open, auth, tools: { refund, lookup }, access: { refund: () => true } });
    await (await post(relaxed, { role: "member" })).text();
    expect(names(open)).toEqual(["lookup", "refund"]);
  });

  it("keeps the tool a plain AI SDK tool", () => {
    const refund = tool({ description: "Refund", inputSchema: z.object({}), approval: true, access: () => true, execute: async () => ({}) });
    expect("approval" in refund).toBe(false);
    expect("access" in refund).toBe(false);
  });
});

describe("toolsets", () => {
  const refund = tool({ description: "Refund", inputSchema: z.object({ orderId: z.string() }), execute: async () => ({ ok: true }) });
  const invoice = tool({ description: "Invoice", inputSchema: z.object({}), execute: async () => ({}) });
  const lookup = tool({ description: "Look up", inputSchema: z.object({}), execute: async () => ({}) });

  it("keeps a toolset's tools out until the model loads it", async () => {
    const model = new MockLanguageModelV4({
      doStream: [toolCall("loadTools", { toolset: "billing" }), toolCall("refund", { orderId: "42" }), textReply("Refunded.")],
    });
    const agent = defineAgent({
      model,
      tools: { refund, invoice, lookup },
      toolsets: { billing: { description: "Refunds and invoices", tools: ["refund", "invoice"] } },
    });
    const message = await reply(await post(agent));

    expect(names(model, 0)).toEqual(["loadTools", "lookup"]);
    expect((model.doStreamCalls[0].tools?.find((t) => t.name === "loadTools") as { description?: string }).description).toContain("- billing: Refunds and invoices");
    expect(names(model, 1)).toEqual(["invoice", "loadTools", "lookup", "refund"]);
    expect((message.parts.find((p: any) => p.type === "tool-refund") as any).output).toEqual({ ok: true });
  });

  it("does not offer tools the caller may not use", async () => {
    const model = new MockLanguageModelV4({ doStream: [toolCall("loadTools", { toolset: "billing" }), textReply("ok")] });
    const agent = defineAgent({
      model,
      auth,
      tools: { refund, invoice },
      access: { refund: () => false },
      toolsets: { billing: { description: "Billing", tools: ["refund", "invoice"] } },
    });
    const message = await reply(await post(agent));
    expect((message.parts.find((p: any) => p.type === "tool-loadTools") as any).output).toEqual({
      toolset: "billing",
      tools: ["invoice"],
    });
    expect(names(model, 1)).toEqual(["invoice", "loadTools"]);
  });

  it("takes a folder's tools when the toolset lists none", () => {
    const agent = fromFolder(
      defineAgent({ model: replyWith("ok"), toolsets: { billing: { description: "Billing" } } }),
      {
        name: "s",
        tools: [
          { path: "billing/refunds.ts", module: { refund } },
          { path: "billing/index.ts", module: { default: invoice } },
          { path: "lookup.ts", module: { default: lookup } },
        ],
      },
    );
    expect(agent.config.toolsets?.billing.tools?.sort()).toEqual(["billing", "refund"]);
  });

  it("explains a toolset with no tools or unknown ones", async () => {
    const empty = defineAgent({ model: replyWith("ok"), tools: { lookup }, toolsets: { billing: { description: "Billing" } } });
    expect(((await (await post(empty)).json()) as { error: string }).error).toMatch(/toolset "billing" has no tools/);

    const unknown = defineAgent({ model: replyWith("ok"), tools: { lookup }, toolsets: { billing: { description: "B", tools: ["refnud"] } } });
    expect(((await (await post(unknown)).json()) as { error: string }).error).toMatch(/toolset "billing" lists tools .*refnud/);
  });
});

describe("context", () => {
  it("adds per-request context to the instructions, with the browser's hints", async () => {
    const model = new MockLanguageModelV4({ doStream: async () => textReply("ok") });
    const agent = defineAgent({
      model,
      auth,
      instructions: "You are the support agent.",
      context: ({ user, client }) => `The user is a ${(user as unknown as { role: string }).role}, on ${String(client.page)}.`,
    });
    await (await post(agent, { role: "admin", context: { page: "/orders/42" } })).text();
    expect(model.doStreamCalls[0].prompt[0]).toEqual({
      role: "system",
      content: "You are the support agent.\n\nThe user is a admin, on /orders/42.",
    });
  });

  it("ignores browser context that is not a small JSON object", async () => {
    const seen: unknown[] = [];
    const agent = defineAgent({
      model: replyWith("ok"),
      context: ({ client }) => {
        seen.push(client);
        return undefined;
      },
    });
    await (await post(agent, { context: ["a"] })).text();
    await (await post(agent, { context: { big: "x".repeat(9000) } })).text();
    expect(seen).toEqual([{}, {}]);
  });
});
