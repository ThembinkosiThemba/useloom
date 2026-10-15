import { tool } from "useloom";
import { z } from "zod";

export default tool({
  description: "List every Loom docs page with a one-line summary.",
  input: z.object({}),
  run: async () => {
    const res = await fetch("https://loom.mkhonta.com/docs/llms.txt");
    return res.ok ? await res.text() : { error: "Docs are unavailable right now." };
  },
});
