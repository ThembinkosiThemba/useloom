import { tool } from "useloom";
import { z } from "zod";

export default tool({
  description: "Look up an order",
  input: z.object({ id: z.string() }),
  run: async ({ id }) => ({ id, status: "shipped" }),
});
