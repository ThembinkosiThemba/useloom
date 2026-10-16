import { tool } from "useloom";
import { z } from "zod";

// Several tools in one file: each named export is a tool, named by its export.
export const MAX_REFUND = 500;

export const refundOrder = tool({
  description: "Refund an order",
  inputSchema: z.object({ id: z.string() }),
  execute: async ({ id }) => ({ id, refunded: true }),
});

export const refundStatus = tool({
  description: "Check a refund",
  inputSchema: z.object({ id: z.string() }),
  execute: async ({ id }) => ({ id, status: "pending" }),
});
