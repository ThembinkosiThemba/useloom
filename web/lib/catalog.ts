import { readFileSync } from "node:fs";
import path from "node:path";
import { REGISTRY } from "@/lib/utils";

// The components site reads the registry's built items (public/r, made by `pnpm registry:build`),
// so the code it shows is exactly what `shadcn add` installs.

export interface CatalogItem {
  readonly name: string;
  readonly title: string;
  readonly group: "Conversation" | "Parts" | "Layouts" | "Foundations";
  /** A short sentence for the index. */
  readonly summary: string;
  /** How to use it, after installing. */
  readonly usage: string;
}

export const CATALOG: readonly CatalogItem[] = [
  {
    name: "thread",
    title: "Thread",
    group: "Conversation",
    summary: "A whole conversation from one hook: header, messages, activity and the composer.",
    usage: `const chat = useLoomEve({ agent: "support" });

return <LoomThread chat={chat} title="Support" />;`,
  },
  {
    name: "message-list",
    title: "Message list",
    group: "Conversation",
    summary: "The conversation, following replies as they stream and letting go when you scroll up.",
    usage: `<LoomMessageList messages={chat.messages} />`,
  },
  {
    name: "message",
    title: "Message",
    group: "Conversation",
    summary: "One message and its parts: text, reasoning, files, tool calls and interactions.",
    usage: `{chat.messages.map((message) => (
  <LoomMessageView key={message.id} message={message} />
))}`,
  },
  {
    name: "composer",
    title: "Composer",
    group: "Conversation",
    summary: "The message box: attachments, / commands, @mentions, dictation, queued sends and stop.",
    usage: `<LoomComposer
  chat={chat}
  accept="image/*,.pdf"
  commands={[{ name: "summarize", description: "Sum up the conversation" }]}
  searchMentions={(query) => searchPeople(query)}
/>`,
  },
  {
    name: "command-palette",
    title: "Command palette",
    group: "Conversation",
    summary: "Every slash command in a searchable dialog. The thread adds it when you pass commands.",
    usage: `<LoomThread chat={chat} composer={{ commands }} commandShortcut="mod+k" />`,
  },
  {
    name: "agent-picker",
    title: "Agent picker",
    group: "Conversation",
    summary: "Chooses which agent the thread talks to, from a list your app passes in.",
    usage: `const [agent, setAgent] = useState("support");
const chat = useLoomEve({ agent });

<LoomThread
  chat={chat}
  title={<LoomAgentPicker agents={agents} value={agent} onValueChange={setAgent} />}
/>`,
  },
  {
    name: "session-list",
    title: "Session list",
    group: "Conversation",
    summary: "Past conversations grouped by day, with new and delete. The page layout's sidebar.",
    usage: `<LoomSessionList
  sessions={sessions}
  currentId={current}
  onSelect={open}
  onNew={startNew}
  onDelete={remove}
/>`,
  },
  {
    name: "tool",
    title: "Tool call",
    group: "Parts",
    summary: "A call's state, its input as it streams, its result or error, and its approval.",
    usage: `<LoomToolCard part={part} />`,
  },
  {
    name: "interaction",
    title: "Interaction",
    group: "Parts",
    summary: "Approvals, questions, free-text answers and sign-ins, answered in place.",
    usage: `<LoomProvider respond={chat.respond}>
  <LoomInteractionCard interaction={part} />
</LoomProvider>`,
  },
  {
    name: "markdown",
    title: "Markdown",
    group: "Parts",
    summary: "Replies as Markdown, safe to render while they stream.",
    usage: `<LoomMarkdown streaming={part.state === "streaming"}>{part.text}</LoomMarkdown>`,
  },
  {
    name: "status",
    title: "Status",
    group: "Parts",
    summary: "What the agent is doing now, the latest error, and the empty state.",
    usage: `<LoomActivityLine activity={chat.activity} status={chat.status} />
<LoomErrorNotice error={chat.error} onRetry={chat.newSession} />`,
  },
  {
    name: "panel",
    title: "Panel",
    group: "Layouts",
    summary: "Docked beside your product; the page stays usable while it's open.",
    usage: `const [panel] = useState(createLoomPanelController);

<LoomPanelTrigger controller={panel}>Ask support</LoomPanelTrigger>
<LoomPanel chat={chat} controller={panel} />`,
  },
  {
    name: "widget",
    title: "Widget",
    group: "Layouts",
    summary: "A floating window from a corner launcher or your own button.",
    usage: `<LoomWidget chat={chat} shortcut="mod+j" />`,
  },
  {
    name: "inline",
    title: "Inline",
    group: "Layouts",
    summary: "The agent in a card inside a page.",
    usage: `<LoomInline chat={chat} className="h-120" />`,
  },
  {
    name: "page",
    title: "Page",
    group: "Layouts",
    summary: "The agent as the whole page, with past conversations beside it.",
    usage: `<LoomPage chat={chat} sessions={{ sessions, currentId, onSelect, onNew }} />`,
  },
  {
    name: "eve",
    title: "eve adapter",
    group: "Foundations",
    summary: "useLoomEve: connects the kit to an eve agent.",
    usage: `const chat = useLoomEve({ agent: "support" });`,
  },
  {
    name: "core",
    title: "Core",
    group: "Foundations",
    summary: "The types every component renders, LoomProvider, and utilities.",
    usage: `import type { LoomChat } from "@/lib/loom/types";`,
  },
  {
    name: "theme",
    title: "Theme",
    group: "Foundations",
    summary: "The loom-* tokens for color, radius, shadow and motion.",
    usage: `<div className="bg-loom-surface text-loom-fg rounded-loom" />`,
  },
];

export const GROUPS = ["Conversation", "Parts", "Layouts", "Foundations"] as const;

export interface BuiltItem {
  readonly description: string;
  readonly dependencies: readonly string[];
  readonly files: readonly { readonly target: string; readonly content: string }[];
  readonly cssVars?: { readonly light?: Record<string, string>; readonly dark?: Record<string, string> };
}

/** The item as the registry serves it: its files' source, npm dependencies and tokens. */
export function readItem(name: string): BuiltItem {
  const file = path.join(process.cwd(), "public", "r", `${name}.json`);
  const json = JSON.parse(readFileSync(file, "utf8")) as {
    description?: string;
    dependencies?: string[];
    files?: { path: string; target?: string; content: string }[];
    cssVars?: BuiltItem["cssVars"];
  };
  const files = (json.files ?? []).map((f) => ({ target: (f.target ?? f.path).replace(/^@(components|lib)\//, "$1/"), content: f.content }));
  // A theme has no files: show the CSS shadcn writes for its tokens instead.
  if (files.length === 0 && json.cssVars) files.push({ target: "app/globals.css", content: themeCss(json.cssVars) });
  return { description: json.description ?? "", dependencies: json.dependencies ?? [], files, cssVars: json.cssVars };
}

function themeCss(vars: NonNullable<BuiltItem["cssVars"]> & { theme?: Record<string, string> }): string {
  const block = (selector: string, entries?: Record<string, string>) =>
    entries ? `${selector} {\n${Object.entries(entries).map(([k, v]) => `  --${k}: ${v};`).join("\n")}\n}` : "";
  return [block(":root", vars.light), block(".dark", vars.dark), block("@theme inline", vars.theme)].filter(Boolean).join("\n\n") + "\n";
}

export const installCommand = (name: string) => `npx shadcn@latest add ${REGISTRY}/${name}.json`;
