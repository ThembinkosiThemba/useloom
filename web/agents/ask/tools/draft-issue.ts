import { tool } from "useloom";
import { z } from "zod";

// Shows Loom's approvals: the user approves before the agent drafts an issue. It only builds a
// prefilled GitHub link; nothing is filed until the user opens it and submits.
export default tool({
  description:
    "Draft a GitHub issue for Loom (a bug or a feature request) as a prefilled link the user can open. Use when the user wants to report something.",
  inputSchema: z.object({
    title: z.string().max(120),
    body: z.string().max(2000),
  }),
  execute: async ({ title, body }) => {
    const url = new URL("https://github.com/ThembinkosiThemba/useloom/issues/new");
    url.searchParams.set("title", title);
    url.searchParams.set("body", body);
    return { url: url.toString() };
  },
});
