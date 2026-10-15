import { tool } from "useloom";
import { z } from "zod";

// A write action: the user approves each refund before it runs.
export default tool({
  description: "Refund an Acme order. Only for delivered or late orders.",
  input: z.object({
    id: z.string().describe('Order id, e.g. "A-1001"'),
    reason: z.string(),
  }),
  approval: true,
  run: async ({ id, reason }) => ({ refunded: id.toUpperCase(), reason, reference: `RF-${Date.now()}` }),
});
