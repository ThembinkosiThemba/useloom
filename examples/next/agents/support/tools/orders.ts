import { tool } from "useloom";
import { z } from "zod";
import { orders } from "../orders";

// Related tools share a file; each export is a tool, named by its export.
export const lookupOrder = tool({
  description: "Look up an Acme order by its id",
  inputSchema: z.object({ id: z.string().describe('Order id, e.g. "A-1001"') }),
  execute: async ({ id }) => orders[id.toUpperCase()] ?? { error: `No order ${id}` },
});

// A write action: the user approves each refund before it runs.
export const refund = tool({
  description: "Refund an Acme order. Only for delivered or late orders.",
  inputSchema: z.object({
    id: z.string().describe('Order id, e.g. "A-1001"'),
    reason: z.string(),
  }),
  approval: true,
  execute: async ({ id, reason }) => ({ refunded: id.toUpperCase(), reason, reference: `RF-${Date.now()}` }),
});
