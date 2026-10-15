import { readUIMessageStream, type UIMessageChunk } from "ai";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { defineAgent, tool, type LoomUIMessage } from "../src/index";
import { replyWith } from "./helpers";

const user: LoomUIMessage = { id: "u1", role: "user", parts: [{ type: "text", text: "Refund order 42" }] };

function post(agent: ReturnType<typeof defineAgent>, messages: LoomUIMessage[]) {
  return agent.fetch(
    new Request("http://x/", { method: "POST", body: JSON.stringify({ id: "t1", messages }) }),
  );
}

/**
 * Reads a streamed reply into the final assistant message, as the browser would. A reply after an
 * approval continues the existing assistant message, so pass that message in.
 */
async function reply(res: Response, continuing?: LoomUIMessage): Promise<LoomUIMessage> {
  const chunks = (await res.text())
    .split("\n")
    .filter((line) => line.startsWith("data: {"))
    .map((line) => JSON.parse(line.slice(6)) as UIMessageChunk);
  const stream = new ReadableStream<UIMessageChunk>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
  let last: LoomUIMessage | undefined;
  for await (const message of readUIMessageStream<LoomUIMessage>({ stream, message: continuing })) last = message;
  return last!;
}

/** Answers every pending approval, exactly as useChat's addToolApprovalResponse does. */
function answer(message: LoomUIMessage, approved: boolean): LoomUIMessage {
  return {
    ...message,
    parts: message.parts.map((part: any) =>
      part.state === "approval-requested"
        ? { ...part, state: "approval-responded", approval: { ...part.approval, approved } }
        : part,
    ),
  };
}

function refundAgent(options: { approval?: boolean; agentApproval?: Record<string, boolean>; secret?: string } = {}) {
  const run = vi.fn(async ({ orderId }: { orderId: string }) => ({ refunded: orderId }));
  const agent = defineAgent({
    model: replyWith("Refund issued.", { tool: "refund", input: { orderId: "42" } }),
    tools: {
      refund: tool({
        description: "Refund an order",
        input: z.object({ orderId: z.string() }),
        run,
        approval: options.approval ?? true,
      }),
    },
    approval: options.agentApproval,
    approvalSecret: options.secret ?? "test-secret-test-secret-test-secret",
  });
  return { agent, run };
}

afterEach(() => vi.unstubAllEnvs());

describe("tool approval", () => {
  it("waits for approval, then runs the tool when approved", async () => {
    const { agent, run } = refundAgent();
    const first = await reply(await post(agent, [user]));

    const part = first.parts.find((p: any) => p.type === "tool-refund") as any;
    expect(part.state).toBe("approval-requested");
    expect(run).not.toHaveBeenCalled();

    const approved = answer(first, true);
    const second = await reply(await post(agent, [user, approved]), approved);
    expect(run).toHaveBeenCalledOnce();
    const done = second.parts.find((p: any) => p.type === "tool-refund") as any;
    expect(done.state).toBe("output-available");
    expect(done.output).toEqual({ refunded: "42" });

    // The continued message carries the usage of both requests, and keeps its start time.
    expect(first.metadata?.usage?.totalTokens).toBe(2);
    expect(second.metadata?.usage?.totalTokens).toBe(4);
    expect(second.metadata?.createdAt).toBe(first.metadata?.createdAt);
  });

  it("does not run the tool when denied", async () => {
    const { agent, run } = refundAgent();
    const first = await reply(await post(agent, [user]));
    const denied = answer(first, false);
    const second = await reply(await post(agent, [user, denied]), denied);

    expect(run).not.toHaveBeenCalled();
    expect((second.parts.find((p: any) => p.type === "tool-refund") as any).state).toBe("output-denied");
  });

  it("rejects an approval whose input was changed after it was signed", async () => {
    const { agent, run } = refundAgent();
    const first = await reply(await post(agent, [user]));
    const forged = answer(first, true);
    for (const part of forged.parts as any[]) {
      if (part.type === "tool-refund") part.input = { orderId: "9999" };
    }

    const res = await post(agent, [user, forged]);
    await res.text();
    expect(run).not.toHaveBeenCalled();
  });

  it("lets the agent override a tool's own setting", async () => {
    const { agent, run } = refundAgent({ approval: true, agentApproval: { refund: false } });
    await reply(await post(agent, [user]));
    expect(run).toHaveBeenCalledOnce();
  });

  it("refuses to run approval tools in production without a secret", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("LOOM_APPROVAL_SECRET", "");
    const { agent } = refundAgent({ secret: "" });
    const res = await post(agent, [user]);
    expect(res.status).toBe(500);
    expect(((await res.json()) as { error: string }).error).toMatch(/LOOM_APPROVAL_SECRET/);
  });

  it("names unknown tools in the approval setting", async () => {
    const { agent } = refundAgent({ agentApproval: { refnud: true } });
    const res = await post(agent, [user]);
    expect(res.status).toBe(500);
    expect(((await res.json()) as { error: string }).error).toMatch(/refnud/);
  });
});

describe("message metadata", () => {
  it("sends model, token usage, and timing with every reply", async () => {
    const { agent } = refundAgent({ approval: false });
    const message = await reply(await post(agent, [user]));

    expect(message.metadata?.model).toMatch(/mock/);
    expect(message.metadata?.finishReason).toBe("stop");
    expect(message.metadata?.usage).toEqual({ inputTokens: 2, outputTokens: 2, totalTokens: 4 });
    expect(message.metadata?.durationMs).toBeGreaterThanOrEqual(0);
    expect(message.metadata?.createdAt).toBeTypeOf("number");
  });
});
