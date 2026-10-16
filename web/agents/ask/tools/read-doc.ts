import { tool } from "useloom";
import { z } from "zod";
import { docsPage } from "../docs";

export default tool({
  description: 'Read one Loom docs page as Markdown, e.g. "quickstart", "agents", "data".',
  inputSchema: z.object({ page: z.string().regex(/^[a-z0-9-]+(\/[a-z0-9-]+)*$/) }),
  execute: async ({ page }) => (await docsPage(page)) ?? { error: `No docs page "${page}".` },
});
