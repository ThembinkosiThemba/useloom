import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { defineAgent, tool } from "../src/index";
import { textReply, toolCall } from "./helpers";

type Role = "admin" | "member";

function post(agent: ReturnType<typeof defineAgent>, role: Role) {
  return agent.fetch(
    new Request("http://x/", {
      method: "POST",
      headers: { "x-role": role },
      body: JSON.stringify({ id: "t", messages: [{ id: "u", role: "user", parts: [{ type: "text", text: "Refund 42" }] }] }),
    }),
  );
}

/** A model that tries to refund on its first step, whatever tools it was given. */
function refundAgent(access: Record<string, (user: any) => boolean>) {
  const model = new MockLanguageModelV4({
    doStream: [toolCall("refund", { orderId: "42" }), textReply("Done.")],
  });
  const refund = vi.fn(async () => ({ refunded: true }));
  const agent = defineAgent({
    model,
    auth: (req) => ({ id: "u1", role: req.headers.get("x-role") }) as never,
    tools: {
      refund: tool({ description: "Refund an order", inputSchema: z.object({ orderId: z.string() }), execute: refund }),
      lookup: tool({ description: "Look up an order", inputSchema: z.object({ id: z.string() }), execute: async () => ({}) }),
    },
    access,
  });
  return { agent, model, refund };
}

const adminsOnly = { refund: (user: { role: Role }) => user.role === "admin" };

describe("access", () => {
  it("gives allowed callers the tool", async () => {
    const { agent, model, refund } = refundAgent(adminsOnly);
    await (await post(agent, "admin")).text();
    expect(model.doStreamCalls[0].tools?.map((t) => t.name).sort()).toEqual(["lookup", "refund"]);
    expect(refund).toHaveBeenCalledOnce();
  });

  it("leaves denied tools out, and they cannot run even when called", async () => {
    const { agent, model, refund } = refundAgent(adminsOnly);
    const body = await (await post(agent, "member")).text();
    expect(model.doStreamCalls[0].tools?.map((t) => t.name)).toEqual(["lookup"]);
    expect(refund).not.toHaveBeenCalled();
    expect(body).toContain("tool-input-error");
  });

  it("names unknown tools in the access setting", async () => {
    const { agent } = refundAgent({ refnud: () => true });
    const res = await post(agent, "admin");
    expect(res.status).toBe(500);
    expect(((await res.json()) as { error: string }).error).toMatch(/access lists tools .*refnud/);
  });
});

describe("auth", () => {
  it("answers with a Response that auth throws", async () => {
    const agent = defineAgent({
      model: new MockLanguageModelV4({ doStream: async () => textReply("x") }),
      auth: () => {
        throw new Response("Not on this workspace", { status: 403 });
      },
    });
    const res = await agent.fetch(new Request("http://x/", { method: "POST", body: "{}" }));
    expect(res.status).toBe(403);
    expect(await res.text()).toBe("Not on this workspace");
  });
});
