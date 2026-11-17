export const REGISTRY = "https://loom.mkhonta.com/r";

/** Adds the whole conversation (thread) and the eve adapter in one go. */
export const INSTALL_COMMAND = `npx shadcn@latest add ${REGISTRY}/thread.json ${REGISTRY}/eve.json`;

// Shared with the Blume docs under /docs: same origin, same key, same `data-theme` on <html>.
// Blume stores only "light" or "dark"; no value means follow the system.
export const THEME_KEY = "blume-theme";

/** Runs before paint (inlined in <head>) so a stored theme never flashes the wrong colors. */
export const THEME_SCRIPT = `(()=>{try{const t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch{}})()`;

// The setup prompt for coding agents. The docs installation page carries the same steps; keep
// the two in step.
export const AGENT_PROMPT = [
  "Add Loom, the UI kit that works with eve agents, to this app.",
  "",
  "1. Read https://loom.mkhonta.com/docs/llms.txt, then the docs pages you need as Markdown, starting with https://loom.mkhonta.com/docs/installation.md.",
  `2. Run \`${INSTALL_COMMAND}\`. It needs a shadcn project (components.json) with Tailwind v4; run \`npx shadcn@latest init\` first if there isn't one.`,
  "3. In a client component, call `useLoomEve()` from `@/lib/loom/eve` with the same options as `useEveAgent`, and render `<LoomThread chat={chat} />` from `@/components/loom/thread`.",
  "4. For a panel or a floating window instead, add the `panel` or `widget` item the same way and render `<LoomPanel chat={chat} />` or `<LoomWidget chat={chat} />`.",
  "5. Use only APIs that appear in the docs.",
].join("\n");
