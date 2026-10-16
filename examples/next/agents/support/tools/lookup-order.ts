import { tool } from "useloom";
import { z } from "zod";

const orders: Record<string, { status: string; item: string; eta?: string }> = {
  "A-1001": { status: "shipped", item: "Walnut desk lamp", eta: "Friday" },
  "A-1002": { status: "processing", item: "Linen throw" },
  "A-1003": { status: "delivered", item: "Ceramic mug set" },
};

export default tool({
  description: "Look up an Acme order by its id",
  inputSchema: z.object({ id: z.string().describe('Order id, e.g. "A-1001"') }),
  execute: async ({ id }) => orders[id.toUpperCase()] ?? { error: `No order ${id}` },
});
