import { tool } from "useloom";
import { z } from "zod";

// A write action: agent.ts lists it under `approval`, so the user approves each refund first.
export default tool({
  description: "Refund an Acme order. Only for delivered or late orders.",
  inputSchema: z.object({
    id: z.string().describe('Order id, e.g. "A-1001"'),
    reason: z.string(),
  }),
  execute: async ({ id, reason }) => ({ refunded: id.toUpperCase(), reason, reference: `RF-${Date.now()}` }),
});
