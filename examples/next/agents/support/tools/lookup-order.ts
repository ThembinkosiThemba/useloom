import { tool } from "useloom";
import { z } from "zod";
import { orders } from "../orders";

export default tool({
  description: "Look up an Acme order by its id",
  inputSchema: z.object({ id: z.string().describe('Order id, e.g. "A-1001"') }),
  execute: async ({ id }) => orders[id.toUpperCase()] ?? { error: `No order ${id}` },
});
