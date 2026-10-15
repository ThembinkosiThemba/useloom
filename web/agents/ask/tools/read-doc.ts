import { tool } from "useloom";
import { z } from "zod";

export default tool({
  description: 'Read one Loom docs page as Markdown, e.g. "quickstart", "agents", "data".',
  input: z.object({ page: z.string().regex(/^[a-z0-9-]+(\/[a-z0-9-]+)*$/) }),
  run: async ({ page }) => {
    const res = await fetch(`https://loom.mkhonta.com/docs/${page}.md`);
    return res.ok ? await res.text() : { error: `No docs page "${page}".` };
  },
});
