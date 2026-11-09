"use client";

import { useState } from "react";
import {
  AppWindow,
  ArrowRight,
  Brain,
  Code,
  Database,
  History,
  LockKeyhole,
  type LucideIcon,
  ShieldCheck,
  SquareSlash,
  Workflow,
} from "lucide-react";
import { Highlight, Window } from "./ui";

interface Example {
  id: string;
  icon: LucideIcon;
  label: string;
  title: string;
  body: string;
  file: string;
  code: string;
  preview?: React.ReactNode;
  docs: string;
}

const EXAMPLES: Example[] = [
  {
    id: "users",
    icon: LockKeyhole,
    label: "Your users",
    title: "Agents that know who's asking",
    body: "Hand Loom your app's session once. Every tool gets the signed-in user, typed, access rules decide which tools each caller gets, and context tells the model who it's helping and where they are.",
    file: "agents/support/agent.ts",
    code: `export default defineAgent({
  model,
  auth: async (request) => {
    const session = await getSession(request);
    return session ? { id: session.userId, role: session.role } : null;
  },
  // what the model knows about this request; client is the page the user is on
  context: ({ user, client }) => \`The user is a \${user.role}, on \${client.page}.\`,
  access: {
    exportCustomers: (user) => user.role === "admin",
  },
});`,
    docs: "/docs/auth",
  },
  {
    id: "approvals",
    icon: ShieldCheck,
    label: "Approvals",
    title: "Nothing risky runs without a yes",
    body: "Put the rule on the tool, typed by its input, and the agent stops to ask before it runs. Approve and Deny come built into the UI, and the server signs every answer, so an approval can't be forged from the browser.",
    file: "agents/support/tools/billing/refunds.ts",
    code: `export const refundOrder = tool({
  description: "Refund an order",
  inputSchema: z.object({ orderId: z.string(), amount: z.number() }),
  approval: (input) => input.amount > 100, // ask only for large refunds
  execute: async ({ orderId, amount }, { context }) =>
    payments.refund(orderId, amount, { by: context.user.id }),
});`,
    preview: <ApprovalPreview />,
    docs: "/docs/agents#approvals",
  },
  {
    id: "toolsets",
    icon: Workflow,
    label: "Toolsets",
    title: "A hundred tools, a few at a time",
    body: "Group tools in folders and files as your product grows. A toolset keeps a folder's tools out of each call until the model loads it, so large agents stay fast, cheap and accurate.",
    file: "agents/support/agent.ts",
    code: `// tools/billing/refunds.ts, tools/billing/invoices.ts, tools/shipping/...
defineAgent({
  model,
  toolsets: {
    billing: { description: "Refunds, invoices and payment methods" },
    shipping: { description: "Carriers, labels and delivery changes" },
  },
});
// The model loads "billing" when a request needs it, once per thread.`,
    docs: "/docs/agents#toolsets",
  },
  {
    id: "typed",
    icon: Code,
    label: "Typed client",
    title: "Typed from the tool to the screen",
    body: "Loom generates types from your agents folder. Agent names are checked, and every tool call in the browser is typed by its tool's input and output.",
    file: "app/support/chat.tsx",
    code: `const { messages } = useAgent("support"); // "suport" is a type error

for (const part of message.parts) {
  if (part.type === "tool-trackOrder" && part.state === "output-available") {
    part.output.eta; // typed from trackOrder's execute
  }
}`,
    docs: "/docs/agents#the-registry",
  },
  {
    id: "threads",
    icon: History,
    label: "Threads",
    title: "Conversations that stick",
    body: "One line saves every thread to a SQLite file. Refresh the page or restart the server and the conversation picks up where it left off. With auth, threads follow their owner across devices: a user, or a user in one workspace, as you decide.",
    file: "agents/support/agent.ts",
    code: `import { sqliteStore } from "useloom/sqlite";

defineAgent({
  model,
  store: sqliteStore(), // .loom/loom.db, created if missing
});

// In the browser, the saved thread loads on its own:
const { messages, threads, openThread } = useAgent("support", { listThreads: true });`,
    docs: "/docs/data",
  },
  {
    id: "data",
    icon: Database,
    label: "Your data",
    title: "Your data, with your users' permissions",
    body: "Connectors turn a data source into tools. The Supabase connector reads your schema from the database and queries with the caller's own client. It refuses tables row-level security would not protect, and tables are read-only unless you allow writes.",
    file: "agents/support/agent.ts",
    code: `import { supabaseTools } from "useloom/supabase";

defineAgent({
  model,
  connectors: [
    supabaseTools({
      client: ({ request }) => supabaseFor(request), // the caller's session
      owner: "user_id", // every query is scoped to the caller
      tables: { orders: {}, tickets: { write: true } },
    }),
  ],
});`,
    docs: "/docs/data",
  },
  {
    id: "models",
    icon: Brain,
    label: "Any model",
    title: "Any model, no middleman",
    body: "Built on the AI SDK: pass any model it supports, or your own. Calls go straight to the provider you chose. No gateway, no model registry, no extra hop.",
    file: "agents/support/agent.ts",
    code: `import { anthropic } from "@ai-sdk/anthropic";
import { openai } from "@ai-sdk/openai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

defineAgent({ model: anthropic("claude-sonnet-5-5") });
defineAgent({ model: openai("gpt-5.6") });

// Or a model on your own hardware:
const local = createOpenAICompatible({ name: "local", baseURL: "http://localhost:11434/v1" });
defineAgent({ model: local("llama4") });`,
    docs: "/docs/models",
  },
  {
    id: "composer",
    icon: SquareSlash,
    label: "Commands",
    title: "/ commands and @ mentions",
    body: "Define commands and mentions on the agent and the message box offers them as the user types. They run on your server, so @ can mean an order, a page or a customer in your product.",
    file: "agents/support/agent.ts",
    code: `defineAgent({
  model,
  commands: {
    summarize: { description: "Summarize this ticket", prompt: "..." },
  },
  mentions: {
    search: (query) => orders.search(query),
    resolve: (order) => \`The user means order \${order.id}.\`,
  },
});`,
    preview: <ComposerPreview />,
    docs: "/docs/layouts#composer",
  },
];

export function FeatureExamples() {
  const [id, setId] = useState(EXAMPLES[0].id);
  const active = EXAMPLES.find((e) => e.id === id) ?? EXAMPLES[0];

  return (
    <div className="grid gap-8 lg:grid-cols-[300px_1fr]">
      <div
        role="tablist"
        aria-label="Capabilities"
        aria-orientation="vertical"
        className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:flex-col lg:overflow-visible"
      >
        {EXAMPLES.map((e) => (
          <button
            key={e.id}
            type="button"
            role="tab"
            aria-selected={e.id === id}
            onClick={() => setId(e.id)}
            className={`flex shrink-0 items-center gap-3 rounded-full px-4 py-2.5 text-left text-sm transition-colors ${
              e.id === id
                ? "bg-subtle text-foreground shadow-[inset_0_0_0_1px_var(--border)]"
                : "text-muted hover:text-foreground"
            }`}
          >
            <e.icon size={18} />
            <span className="font-medium">{e.label}</span>
          </button>
        ))}
      </div>

      <div role="tabpanel" className="min-w-0">
        <h3 className="text-2xl font-semibold tracking-tight">
          {active.title}
        </h3>
        <p className="mt-3 max-w-2xl leading-relaxed text-muted">
          {active.body}
        </p>
        <a
          href={active.docs}
          className="mt-3 inline-flex items-center gap-1 text-sm font-medium hover:underline"
        >
          Read the docs
          <ArrowRight size={16} />
        </a>
        <div
          className={`mt-6 grid gap-3 ${active.preview ? "xl:grid-cols-[1fr_280px]" : ""}`}
        >
          <Window title={active.file}>
            <pre className="overflow-x-auto p-5 font-mono text-[13px] leading-6">
              <code>
                <Highlight code={active.code} lang="ts" />
              </code>
            </pre>
          </Window>
          {active.preview ? (
            <Window title="What your user sees" icon={AppWindow}>
              <div className="flex flex-1 items-center justify-center p-5">
                {active.preview}
              </div>
            </Window>
          ) : null}
        </div>
      </div>
    </div>
  );
}

// Static stand-ins for Loom's UI, to show the result next to the code.
function ApprovalPreview() {
  return (
    <div aria-hidden className="w-full space-y-3 text-sm">
      <div className="ml-auto w-fit max-w-[85%] rounded-2xl bg-subtle px-3 py-2">
        Order A-1042 is two weeks late. Can I get a refund?
      </div>
      <div className="rounded-xl border border-border bg-background p-3">
        <div className="flex items-center gap-2 font-mono text-xs">
          <ShieldCheck size={16} />
          refund
        </div>
        <p className="mt-1 font-mono text-xs text-muted">
          orderId: &quot;A-1042&quot;
        </p>
        <p className="mt-2 text-xs text-muted">
          This needs your approval before it runs.
        </p>
        <div className="mt-3 flex gap-2 text-xs">
          <span className="rounded-full bg-accent px-3 py-1 font-medium text-accent-foreground">
            Approve
          </span>
          <span className="rounded-full border border-border px-3 py-1">
            Deny
          </span>
        </div>
      </div>
    </div>
  );
}

function ComposerPreview() {
  return (
    <div aria-hidden className="w-full text-sm">
      <div className="mb-2 rounded-xl border border-border bg-background p-1 shadow-sm">
        <div className="flex items-center gap-2 rounded-lg bg-subtle px-2.5 py-2">
          <span className="font-mono text-xs">/summarize</span>
          <span className="truncate text-xs text-muted">
            Summarize this ticket
          </span>
        </div>
        <div className="flex items-center gap-2 px-2.5 py-2">
          <span className="font-mono text-xs">/help</span>
          <span className="truncate text-xs text-muted">What can you do?</span>
        </div>
      </div>
      <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2.5">
        <span>/su</span>
        <span className="h-4 w-px animate-pulse bg-foreground" />
      </div>
    </div>
  );
}
