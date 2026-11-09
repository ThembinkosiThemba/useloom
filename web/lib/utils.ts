export const CREATE_COMMAND = "npx useloom@latest create my-app";

// Shared with the Blume docs under /docs: same origin, same key, same `data-theme` on <html>.
// Blume stores only "light" or "dark"; no value means follow the system.
export const THEME_KEY = "blume-theme";

/** Runs before paint (inlined in <head>) so a stored theme never flashes the wrong colors. */
export const THEME_SCRIPT = `(()=>{try{const t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch{}})()`;

// The setup prompt for coding agents. The docs quickstart carries the same text in a <Prompt>;
// keep the two in step.
export const AGENT_PROMPT = [
  "Set up Loom (the `useloom` npm package) in this project.",
  "",
  "1. Read https://loom.mkhonta.com/docs/llms.txt, then the docs pages you need as Markdown, starting with https://loom.mkhonta.com/docs/quickstart.md.",
  '2. In an empty folder, run `npx useloom@latest create my-app`. In an existing Next.js app, follow "Add Loom to an existing app" in the quickstart:',
  "   - install `useloom`, `ai`, `@ai-sdk/react`, `zod` and the AI SDK provider for the model I use",
  "   - create `agents/assistant/instructions.md` and `agents/assistant/agent.ts`",
  "   - wrap `next.config` with `withLoom` and add the route at `app/api/agents/[name]/route.ts`",
  "   - add `.loom/` to `.gitignore`",
  '   - put `<AgentPanel agent="assistant" />` from `useloom/ui` in the root layout',
  "3. Use only APIs that appear in the docs. Ask me which model provider to use if it isn't clear, and tell me which API key to put in `.env.local`.",
].join("\n");
