import { tool } from "useloom";
import { z } from "zod";

// An index file's default export is named after its folder: "billing".
export default tool({
  description: "Show the billing plan",
  inputSchema: z.object({}),
  execute: async () => ({ plan: "pro" }),
});
