import { AgentTrigger } from "useloom/ui";
import { AgentFiles } from "./_components/agent-files";
import { AskLoomPanel } from "./_components/ask-loom";
import { CopyCommand } from "./_components/copy-command";
import { CopyPrompt } from "./_components/copy-prompt";
import { FeatureExamples } from "./_components/feature-examples";
import { Highlight } from "./_components/highlight";
import { HeroTerminal } from "./_components/hero-terminal";
import { Icon, type IconName } from "./_components/icon";
import { SiteFooter } from "./_components/site-footer";
import { SiteHeader } from "./_components/site-header";

const CREATE = "npx useloom@latest create my-app";

const STACK = ["AI SDK", "Anthropic", "OpenAI", "Google", "Mistral", "OpenRouter", "Next.js", "React", "SQLite", "Supabase"];

const LAYOUTS: { name: string; icon: IconName; body: string; code: string; frame: "panel" | "widget" | "inline" }[] = [
  {
    name: "Panel",
    icon: "view_sidebar",
    body: "Docked beside your product, on every page. Pushes the page aside or slides over it.",
    code: `<AgentPanel agent="support" />`,
    frame: "panel",
  },
  {
    name: "Widget",
    icon: "widgets",
    body: "A floating window over your product, opened from a launcher in the corner.",
    code: `<AgentWidget agent="support" />`,
    frame: "widget",
  },
  {
    name: "Inline",
    icon: "web_asset",
    body: "The agent in a page or card of its own. It fills its container.",
    code: `<AgentInline agent="support" />`,
    frame: "inline",
  },
];

// The real files behind the Ask Loom agent on this page.
const ASK_FILES = [
  { name: "instructions.md", note: "Read the docs before answering" },
  { name: "agent.ts", note: "Haiku, commands, @ docs mentions, approvals" },
  { name: "tools/search-docs.ts", note: "Find the sections that answer a question" },
  { name: "tools/read-doc.ts", note: "Read one docs page" },
  { name: "tools/draft-issue.ts", note: "Draft a GitHub issue, after you approve" },
];

const INCLUDED = [
  "Agent runtime and streaming",
  "One route for every agent",
  "Typed users in every tool",
  "Per-user access and approvals",
  "Saved threads in SQLite",
  "Data connectors",
  "Panel, widget and inline UI",
  "Agent folders and codegen",
];

const LEFT_OUT = ["Retrieval and embeddings", "Evals", "Workflow engines", "Hosted platforms"];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div aria-hidden className="grid-backdrop pointer-events-none absolute inset-0" />
          <div className="relative mx-auto max-w-6xl px-4 pt-20 pb-20 text-center sm:px-6 sm:pt-28">
            <a
              href="/ui"
              className="mb-8 inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1 text-xs text-muted transition-colors hover:text-foreground"
            >
              <Icon name="auto_awesome" size={16} />
              New: panel, widget and inline layouts
              <Icon name="chevron_right" size={16} />
            </a>
            <h1 className="display mx-auto max-w-4xl text-5xl font-semibold sm:text-7xl">
              A fully capable agent in one command.
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted">
              Loom is the TypeScript framework for agents inside the product you already run. Your
              users, your data and your UI, wired to any model on the AI SDK.
            </p>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
              <a
                href="/docs/quickstart"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-accent px-5 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90"
              >
                Get started
                <Icon name="arrow_forward" size={16} />
              </a>
              <CopyCommand command={CREATE} />
              <CopyPrompt />
            </div>

            <div className="mt-16">
              <HeroTerminal />
              <p className="mt-4 text-sm text-muted">
                Then open localhost:3000: a chat with your agent, a tool, saved threads and the route
                that serves it.
              </p>
            </div>
          </div>
        </section>

        {/* Works with */}
        <section className="border-y border-border">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-3 px-4 py-6 sm:px-6">
            <span className="text-xs font-medium tracking-wider text-muted uppercase">Works with</span>
            {STACK.map((name) => (
              <span key={name} className="font-mono text-sm text-muted">
                {name}
              </span>
            ))}
          </div>
        </section>

        {/* An agent is a folder */}
        <section className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
          <SectionHeading
            icon="folder_open"
            eyebrow="Conventions"
            title="An agent is a folder."
            body="Instructions in Markdown, tools in TypeScript, one route for every agent, and the UI that talks to it. Loom generates the wiring as you add files."
          />
          <div className="mt-12">
            <AgentFiles />
          </div>
        </section>

        {/* Capabilities */}
        <section className="border-t border-border">
          <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
            <SectionHeading
              icon="package_2"
              eyebrow="One package"
              title="Everything an agent in your product needs."
              body="Auth, approvals, threads, data and models, from the server to the message box. Each one is a few lines on the agent."
            />
            <div className="mt-12">
              <FeatureExamples />
            </div>
          </div>
        </section>

        {/* Layouts */}
        <section className="border-t border-border">
          <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <SectionHeading
                icon="side_navigation"
                eyebrow="useloom/ui"
                title="Put the agent where your users work."
                body="Three layouts with tool calls, approvals, past chats, attachments and voice built in. No CSS to import; theme them with variables."
              />
              <a href="/ui" className="inline-flex items-center gap-1 text-sm font-medium hover:underline">
                See them live
                <Icon name="arrow_forward" size={16} />
              </a>
            </div>
            <div className="mt-12 grid gap-4 md:grid-cols-3">
              {LAYOUTS.map((layout) => (
                <div key={layout.name} className="flex flex-col overflow-hidden rounded-xl border border-border">
                  <LayoutFrame kind={layout.frame} />
                  <div className="flex flex-1 flex-col border-t border-border p-5">
                    <h3 className="flex items-center gap-2 font-medium">
                      <Icon name={layout.icon} size={20} />
                      {layout.name}
                    </h3>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{layout.body}</p>
                    <pre className="mt-4 overflow-x-auto rounded-lg border border-border bg-code px-3 py-2 font-mono text-xs">
                      <Highlight code={layout.code} lang="tsx" />
                    </pre>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Ask Loom */}
        <section id="ask" className="border-t border-border bg-subtle">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-24 sm:px-6 lg:grid-cols-2">
            <div>
              <SectionHeading
                icon="forum"
                eyebrow="Live"
                title="This page has an agent."
                body="Ask Loom answers from the docs, with code. It's a Loom agent in a panel, the same one you'd put in your product: / for commands, @ to point at a docs page, and it asks before drafting an issue."
              />
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <AgentTrigger agent="ask" className="loom-hero-trigger" icon={<Icon name="auto_awesome" size={18} />}>
                  Ask Loom
                </AgentTrigger>
                <span className="text-sm text-muted">
                  or press <kbd className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-xs">⌘K</kbd>{" "}
                  / <kbd className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-xs">Ctrl K</kbd>
                </span>
              </div>
            </div>
            <div className="rounded-xl border border-border bg-background p-3 font-mono text-[13px]">
              <p className="flex items-center gap-2 px-2 pt-1 pb-3 text-muted">
                <Icon name="folder" size={16} filled />
                agents/ask/
              </p>
              <ul className="divide-y divide-border">
                {ASK_FILES.map((file) => (
                  <li key={file.name} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-2 py-2.5">
                    <span className="flex items-center gap-2">
                      <Icon name="description" size={16} className="self-center text-muted" />
                      {file.name}
                    </span>
                    <span className="font-sans text-xs text-muted">{file.note}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Small on purpose */}
        <section className="border-t border-border">
          <div className="mx-auto grid max-w-6xl gap-12 px-4 py-24 sm:px-6 lg:grid-cols-2">
            <SectionHeading
              icon="hub"
              eyebrow="Scope"
              title="Small on purpose."
              body="Loom gets an agent from your server to your users and stops there. Everything else you build on top with the AI SDK and the tools you already use, and anything you don't import is never bundled."
            />
            <div className="grid gap-6 sm:grid-cols-2">
              <div className="rounded-xl border border-border p-5">
                <p className="mb-4 text-sm font-medium">In Loom</p>
                <ul className="space-y-2.5 text-sm">
                  {INCLUDED.map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <Icon name="check_circle" size={18} filled className="text-success" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-border p-5">
                <p className="mb-4 text-sm font-medium">On top of Loom</p>
                <ul className="space-y-2.5 text-sm text-muted">
                  {LEFT_OUT.map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <Icon name="do_not_disturb_on" size={18} />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Final call */}
        <section className="relative overflow-hidden border-t border-border">
          <div aria-hidden className="grid-backdrop pointer-events-none absolute inset-0" />
          <div className="relative mx-auto flex max-w-6xl flex-col items-center gap-8 px-4 py-28 text-center sm:px-6">
            <Icon name="rocket_launch" size={32} />
            <h2 className="display max-w-3xl text-4xl font-semibold sm:text-6xl">
              Ship an agent your users can actually talk to.
            </h2>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <CopyCommand command={CREATE} />
              <CopyPrompt />
              <a
                href="/docs/quickstart"
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-background px-5 text-sm font-medium transition-colors hover:bg-subtle"
              >
                <Icon name="menu_book" size={18} />
                Read the quickstart
              </a>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
      <AskLoomPanel />
    </div>
  );
}

function SectionHeading({
  icon,
  eyebrow,
  title,
  body,
}: {
  icon: IconName;
  eyebrow: string;
  title: string;
  body: string;
}) {
  return (
    <div className="max-w-2xl">
      <p className="mb-4 inline-flex items-center gap-2 font-mono text-xs text-muted">
        <Icon name={icon} size={16} />
        {eyebrow}
      </p>
      <h2 className="display text-3xl font-semibold sm:text-5xl">{title}</h2>
      <p className="mt-4 leading-relaxed text-muted">{body}</p>
    </div>
  );
}

/** A wireframe of a product page, with the agent placed the way each layout places it. */
function LayoutFrame({ kind }: { kind: "panel" | "widget" | "inline" }) {
  const line = "h-2 rounded-full bg-border";
  const agent = (
    <div className="flex h-full flex-col gap-1.5 rounded-md border border-border bg-background p-2">
      <div className="h-1.5 w-1/2 rounded-full bg-foreground/60" />
      <div className="ml-auto h-3 w-3/4 rounded-md bg-subtle" />
      <div className="h-3 w-5/6 rounded-md bg-subtle" />
      <div className="mt-auto h-3 rounded-md border border-border" />
    </div>
  );
  return (
    <div aria-hidden className="relative h-44 bg-subtle p-4">
      <div className="flex h-full gap-3 rounded-lg border border-border bg-background p-3">
        <div className={`flex flex-col gap-2 ${kind === "panel" ? "flex-1" : "w-full"}`}>
          <div className={`${line} w-1/3 bg-foreground/30`} />
          {kind === "inline" ? (
            <div className="mx-auto mt-1 h-full w-4/5">{agent}</div>
          ) : (
            <>
              <div className={`${line} w-5/6`} />
              <div className={`${line} w-2/3`} />
              <div className={`${line} w-3/4`} />
              <div className={`${line} w-1/2`} />
            </>
          )}
        </div>
        {kind === "panel" ? <div className="w-2/5">{agent}</div> : null}
      </div>
      {kind === "widget" ? <div className="absolute right-6 bottom-6 h-24 w-28 shadow-lg">{agent}</div> : null}
    </div>
  );
}
