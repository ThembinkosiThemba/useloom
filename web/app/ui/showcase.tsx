"use client";

import { useState, type CSSProperties } from "react";
import { AgentInline, AgentPanel, AgentTrigger, AgentWidget, useAgentOpener } from "useloom/ui";
import { ASK_LABELS, ASK_SUGGESTIONS as SUGGESTIONS } from "../_components/ask-loom";
import { Highlight } from "../_components/highlight";
import { Icon } from "../_components/icon";

const LAYOUTS = {
  inline: {
    label: "Inline",
    blurb: "The agent in a page or a card of its own. It fills its container.",
    code: `import { AgentInline } from "useloom/ui";

<div style={{ height: 600 }}>
  <AgentInline agent="ask" />
</div>`,
  },
  panel: {
    label: "Panel",
    blurb: "Docked beside your product and pushing it aside, on every page. Open it from the header, here, or with ⌘K / Ctrl+K.",
    code: `import { AgentPanel, AgentTrigger } from "useloom/ui";

// app/layout.tsx: in your navigation, and once for the whole app
<AgentTrigger agent="ask">Ask Loom</AgentTrigger>
<AgentPanel agent="ask" launcher={false} mode="push" />`,
  },
  widget: {
    label: "Widget",
    blurb: "A floating window over your product, opened from Loom's launcher in the corner or from your own button.",
    code: `import { AgentWidget } from "useloom/ui";

<AgentWidget agent="ask" position="bottom-right" />`,
  },
} as const;
type Layout = keyof typeof LAYOUTS;

const FEATURES = [
  { title: "/ commands", body: "Type / for the agent's commands: /quickstart, /example, /explain. Each one is a prompt you define on the agent." },
  { title: "@ mentions", body: "Type @ to point at a docs page. Your agent decides what can be mentioned and what the model learns about it." },
  { title: "Attachments", body: "Pick, paste or drop a screenshot. The agent decides which files it takes; the server checks every one." },
  { title: "Voice", body: "Tap the mic and talk: the browser's dictation, or your transcription model on the server." },
  { title: "Approvals", body: 'Ask it to "file a bug about…". It asks you before drafting the issue, with Approve and Deny.' },
  { title: "Past chats", body: "The clock icon lists earlier conversations. With your auth on the agent, they follow the user across devices." },
];

const AGENT_CODE = `defineAgent({
  model: anthropic("claude-haiku-5-5"),
  approval: { draftIssue: true },
  mentions: {
    search: async (query) => (await docsPages()).filter(...),
    resolve: (mention) => \`Read it with readDoc("\${mention.id}").\`,
  },
  commands: {
    quickstart: { description: "Walk me through getting started", prompt: "..." },
    explain: { description: "Explain a Loom concept", prompt: (topic) => \`Explain "\${topic}"...\` },
  },
});`;

const ACCENTS = [
  { name: "Site", value: undefined },
  { name: "Indigo", value: "#4f46e5" },
  { name: "Emerald", value: "#059669" },
  { name: "Orange", value: "#ea580c" },
];
const RADII = [
  { name: "Sharp", value: "6px" },
  { name: "Round", value: "12px" },
  { name: "Soft", value: "20px" },
];

export function Showcase() {
  const [layout, setLayout] = useState<Layout>("inline");
  // One layout at a time: picking a tab closes the panel if it is open.
  const panel = useAgentOpener("ask");
  const pick = (next: Layout) => {
    setLayout(next);
    if (next !== "panel") panel.setOpen(false);
  };
  const [accent, setAccent] = useState<string | undefined>(undefined);
  const [radius, setRadius] = useState("12px");

  // Theming is plain CSS variables; everything below inherits them, the panel included.
  const theme = {
    ...(accent ? { "--loom-accent": accent, "--loom-accent-fg": "#fff" } : {}),
    "--loom-radius": radius,
  } as CSSProperties;

  return (
    <main className="flex-1" style={theme}>
      <section className="mx-auto max-w-6xl px-4 pt-20 pb-14 sm:px-6 sm:pt-24">
        <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-xs text-muted">
          <span className="size-1.5 rounded-full bg-foreground" />
          useloom/ui · live
        </p>
        <h1 className="display max-w-4xl text-5xl font-semibold sm:text-7xl">Put the agent where your users work.</h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">
          A docked panel, a floating window, or inline. Commands, mentions, attachments, voice and approvals come
          built in, configured on your agent. Everything here is live: it&apos;s the Ask Loom agent, reading these docs.
        </p>
        <div className="mt-10 flex flex-wrap items-center gap-3">
          <AgentTrigger agent="ask" className="loom-hero-trigger" icon={<Icon name="view_sidebar" size={18} />}>
            Open the agent panel
          </AgentTrigger>
          <a
            href="/docs/layouts"
            className="inline-flex h-11 items-center rounded-lg border border-border px-5 text-sm font-medium transition-colors hover:bg-subtle"
          >
            Read the docs
          </a>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="display text-3xl font-semibold sm:text-4xl">Three layouts</h2>
            <p className="mt-3 max-w-xl text-muted">{LAYOUTS[layout].blurb}</p>
          </div>
          <div role="tablist" aria-label="Layout" className="inline-flex rounded-lg border border-border p-1 text-sm">
            {(Object.keys(LAYOUTS) as Layout[]).map((key) => (
              <button
                key={key}
                role="tab"
                type="button"
                aria-selected={layout === key}
                onClick={() => pick(key)}
                className={`rounded-md px-4 py-1.5 transition-colors ${
                  layout === key ? "bg-accent text-accent-foreground" : "text-muted hover:text-foreground"
                }`}
              >
                {LAYOUTS[key].label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="h-[620px]">
            {layout === "inline" ? (
              <AgentInline agent="ask" title="Ask Loom" labels={ASK_LABELS} suggestions={SUGGESTIONS} />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-border bg-subtle p-8 text-center">
                <p className="max-w-sm text-muted">
                  {layout === "panel"
                    ? "The panel docks on the right and pushes this page aside."
                    : "The widget's launcher is in the bottom-right corner, with Loom's agent icon."}
                </p>
                {layout === "panel" ? <AgentTrigger agent="ask" icon={<Icon name="view_sidebar" size={16} />}>Open the panel</AgentTrigger> : <AgentTrigger agent="ask-widget" icon={<Icon name="widgets" size={16} />}>Open the widget</AgentTrigger>}
              </div>
            )}
          </div>
          <pre className="h-fit overflow-x-auto rounded-xl border border-border bg-code p-5 font-mono text-[13px] leading-relaxed">
            <Highlight code={LAYOUTS[layout].code} lang="tsx" />
          </pre>
        </div>
      </section>

      <section className="border-t border-border">
        <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
          <h2 className="display max-w-2xl text-3xl font-semibold sm:text-5xl">An agent, not a chat box.</h2>
          <p className="mt-4 max-w-2xl leading-relaxed text-muted">
            The composer does what your agent allows. Mentions and commands are defined on the agent and run on your
            server with the signed-in user, so they mean whatever they mean in your product.
          </p>
          <div className="mt-12 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="bg-background p-6">
                <h3 className="font-medium">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{f.body}</p>
              </div>
            ))}
          </div>
          <pre className="mt-8 overflow-x-auto rounded-xl border border-border bg-code p-5 font-mono text-[13px] leading-relaxed">
            <Highlight code={AGENT_CODE} lang="ts" />
          </pre>
        </div>
      </section>

      <section className="border-t border-border">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-24 sm:px-6 lg:grid-cols-2">
          <div>
            <h2 className="display text-3xl font-semibold sm:text-5xl">Yours to style.</h2>
            <p className="mt-4 leading-relaxed text-muted">
              No CSS to import and no Tailwind to set up. Set <code className="font-mono text-sm">--loom-*</code>{" "}
              variables and the layouts follow, in light and dark. Your own CSS always wins. Try it on this page:
            </p>
            <div className="mt-8 space-y-5 text-sm">
              <Swatches label="Accent" options={ACCENTS} value={accent} onChange={setAccent} />
              <Swatches label="Corners" options={RADII} value={radius} onChange={(v) => setRadius(v ?? "12px")} />
            </div>
          </div>
          <pre className="h-fit overflow-x-auto rounded-xl border border-border bg-code p-5 font-mono text-[13px] leading-relaxed">
            <Highlight
              code={`:root {
  --loom-accent: ${accent ?? "var(--accent)"};
  --loom-radius: ${radius};
  --loom-font: var(--font-inter);
}`}
              lang="css"
            />
          </pre>
        </div>
      </section>

      <section className="border-t border-border">
        <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
          <h2 className="display text-3xl font-semibold sm:text-5xl">Open it from anywhere.</h2>
          <p className="mt-4 max-w-2xl leading-relaxed text-muted">
            The &quot;Ask Loom&quot; button in this page&apos;s header is an <code className="font-mono text-sm">AgentTrigger</code>. Put
            the agent&apos;s opener in your navigation, a toolbar, or next to a form, and hide Loom&apos;s launcher.
          </p>
          <pre className="mt-8 overflow-x-auto rounded-xl border border-border bg-code p-5 font-mono text-[13px] leading-relaxed">
            <Highlight
              code={`<nav>
  <a href="/orders">Orders</a>
  <AgentTrigger agent="support">Ask support</AgentTrigger>
</nav>

<AgentPanel agent="support" launcher={false} />

// Or your own control:
const { open, toggle } = useAgentOpener("support");`}
              lang="tsx"
            />
          </pre>
        </div>
      </section>

      {/* The page's agent: a panel opened from the header, and a widget for the Widget tab. */}
      <AgentPanel agent="ask" title="Ask Loom" labels={ASK_LABELS} launcher={false} mode="push" width={420} suggestions={SUGGESTIONS} />
      {layout === "widget" ? <AgentWidget id="ask-widget" agent="ask" title="Ask Loom" labels={ASK_LABELS} suggestions={SUGGESTIONS} /> : null}
    </main>
  );
}

function Swatches({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { name: string; value: string | undefined }[];
  value: string | undefined;
  onChange: (value: string | undefined) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-16 text-muted">{label}</span>
      {options.map((o) => (
        <button
          key={o.name}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 transition-colors ${
            value === o.value ? "border-foreground" : "border-border hover:bg-subtle"
          }`}
        >
          {label === "Accent" ? (
            <span className="size-3 rounded-full" style={{ background: o.value ?? "var(--accent)" }} />
          ) : null}
          {o.name}
        </button>
      ))}
    </div>
  );
}
