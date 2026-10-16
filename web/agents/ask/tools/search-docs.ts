import { tool } from "useloom";
import { z } from "zod";
import { searchDocs } from "../docs";

export default tool({
  description:
    "Search the Loom docs. Returns the best-matching sections with their text and a link. Use it first for any question about Loom.",
  inputSchema: z.object({
    query: z.string().min(2).max(200).describe("Keywords or the user's question, e.g. 'tool approval' or 'supabase row level security'"),
  }),
  execute: async ({ query }) => {
    const sections = await searchDocs(query);
    return sections.length > 0
      ? { sections }
      : { sections, note: "No matching sections. Try other keywords, or listDocs to see every page." };
  },
});
