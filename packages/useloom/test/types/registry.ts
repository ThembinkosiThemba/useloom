// Type tests for typed tool rules and the registry's agent types (what `loom gen` writes).
import { MockLanguageModelV4 } from "ai/test";
import { defineAgent, tool, type AgentTools, type ModuleTools } from "useloom";
import { useAgent } from "useloom/react";
import { z } from "zod";

const model = new MockLanguageModelV4();

// A tool's approval rule is typed by its input.
tool({
  description: "Refund",
  inputSchema: z.object({ orderId: z.string(), amount: z.number() }),
  approval: (input) => input.amount > 100,
  access: (user) => user.role === "admin",
  execute: async () => ({ refunded: true }),
});

tool({
  description: "Refund",
  inputSchema: z.object({ orderId: z.string() }),
  // @ts-expect-error the input has no amount
  approval: (input) => input.amount > 100,
  execute: async () => ({ refunded: true }),
});

// What the registry declares for an agent: tools from agent.ts and from each tools/ file.
const status = tool({
  description: "Order status",
  inputSchema: z.object({ id: z.string() }),
  execute: async () => ({ status: "shipped" as const }),
});
const agent = defineAgent({
  model,
  auth: () => ({ userId: "u1", workspaceId: "w1", role: "admin" }),
  state: () => ({ runId: "r1" }),
  tools: { status },
});
const refunds = {
  MAX: 500,
  refundOrder: tool({ description: "Refund", inputSchema: z.object({ id: z.string() }), execute: async () => ({ ok: true }) }),
};
const lookup = { default: status };

declare module "useloom" {
  interface LoomAgents {
    support: AgentTools<typeof agent> & ModuleTools<typeof refunds, "refunds"> & ModuleTools<typeof lookup, "lookupOrder">;
  }
}

export function Chat() {
  // @ts-expect-error not an agent in the registry
  useAgent("suport");

  const { messages } = useAgent("support");
  for (const part of messages[0]?.parts ?? []) {
    if (part.type === "tool-status" && part.state === "output-available") {
      const value: "shipped" = part.output.status;
      void value;
    }
    if (part.type === "tool-lookupOrder" && part.state === "input-available") {
      const id: string = part.input.id;
      void id;
    }
    if (part.type === "tool-refundOrder" && part.state === "output-available") {
      const ok: boolean = part.output.ok;
      void ok;
    }
    // @ts-expect-error constants in a tools file are not tools
    if (part.type === "tool-MAX") return null;
  }
  return null;
}

