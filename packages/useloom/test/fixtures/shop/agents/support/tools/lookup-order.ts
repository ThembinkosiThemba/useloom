import { tool } from "useloom";
import { z } from "zod";

export default tool({
  description: "Look up an order",
  inputSchema: z.object({ id: z.string() }),
  execute: async ({ id }) => ({ id, status: "shipped" }),
});
