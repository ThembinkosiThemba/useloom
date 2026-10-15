import Link from "next/link";
import { AgentFiles } from "./_components/agent-files";
import { CopyCommand } from "./_components/copy-command";

const FEATURES = [
  {
    title: "Any model",
    body: "Built on the AI SDK. Use any provider it supports, or plug in your own. Nothing routes through a service you didn't choose.",
  },
  {
    title: "Your data, safely",
    body: "Connectors expose your tables as tools: read-only, allowlisted, and run with the signed-in user's credentials.",
  },
  {
    title: "The UI ships too",
    body: "A useAgent hook and a streaming chat interface copied into your project, so you style it like the rest of your app.",
  },
  {
    title: "A playground in dev",
    body: "loom dev opens a chat for every agent, with each tool call, step and token visible as it happens.",
  },
  {
    title: "Deploy anywhere",
    body: "Agents are web-standard handlers. Run them in your existing app, on Node, Bun, Deno, edge workers, or in a container.",
  },
  {
    title: "Eject anytime",
    body: "loom eject writes your agents out as plain AI SDK code. No lock-in to Loom either.",
  },
];

const ADAPTERS = [
  { group: "Models", items: ["OpenAI", "Anthropic", "Google", "Mistral", "OpenRouter", "Ollama", "Your own"] },
  { group: "Stores", items: ["Memory", "SQLite", "Postgres", "Supabase"] },
  { group: "Connectors", items: ["Supabase", "Postgres", "MCP", "OpenAPI"] },
  { group: "Runtimes", items: ["Node", "Bun", "Deno", "Edge workers", "Docker"] },
];

const INCLUDED = [
  "Agent folder conventions",
  "Server and streaming",
  "Chat UI and React hook",
  "Thread storage",
  "Data connectors",
  "Dev playground",
];

const LEFT_OUT = ["Retrieval and embeddings", "Evals", "Workflow engines", "Voice"];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b border-border bg-background/80 backdrop-blur">
        <nav className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="font-semibold tracking-tight">
            loom
          </Link>
          <div className="flex items-center gap-6 text-sm text-muted">
            <a href="/docs" className="transition-colors hover:text-foreground">
              Docs
            </a>
            <a href="/docs/quickstart" className="transition-colors hover:text-foreground">
              Quickstart
            </a>
            <a href="https://github.com" className="transition-colors hover:text-foreground">
              GitHub
            </a>
          </div>
        </nav>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 pt-20 pb-16 sm:px-6 sm:pt-28">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-xs text-muted">
            <span className="size-1.5 rounded-full bg-foreground" />
            In development
          </p>
          <h1 className="display max-w-4xl text-5xl font-semibold sm:text-7xl">
            Agents, woven from plain files.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">
            Markdown for instructions. TypeScript for tools. Loom handles the
            server, the streaming UI, storage and the playground, on any model,
            deployed anywhere.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-3">
            <a
              href="/docs/quickstart"
              className="inline-flex h-11 items-center rounded-lg bg-accent px-5 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90"
            >
              Get started
            </a>
            <CopyCommand command="npm i useloom" />
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <AgentFiles />
          <p className="mt-4 text-sm text-muted">
            One folder. Loom turns it into an endpoint, a typed client hook and a
            playground tab.
          </p>
        </section>

        <section className="border-t border-border">
          <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
            <h2 className="display max-w-2xl text-3xl font-semibold sm:text-5xl">
              Everything between your files and your users.
            </h2>
            <div className="mt-14 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => (
                <div key={f.title} className="bg-background p-6">
                  <h3 className="font-medium">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-border">
          <div className="mx-auto grid max-w-6xl gap-12 px-4 py-24 sm:px-6 lg:grid-cols-2">
            <div>
              <h2 className="display text-3xl font-semibold sm:text-5xl">
                Small on purpose.
              </h2>
              <p className="mt-6 max-w-md leading-relaxed text-muted">
                Loom does the agent layer and stops there. Everything else you
                build on top with the tools you already use. Integrations are
                separate imports, and anything you don&apos;t import is never
                bundled.
              </p>
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <p className="mb-3 text-sm font-medium">In Loom</p>
                <ul className="space-y-2 text-sm text-muted">
                  {INCLUDED.map((item) => (
                    <li key={item} className="flex gap-2">
                      <span aria-hidden className="text-foreground">+</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-3 text-sm font-medium">On top of Loom</p>
                <ul className="space-y-2 text-sm text-muted">
                  {LEFT_OUT.map((item) => (
                    <li key={item} className="flex gap-2">
                      <span aria-hidden>–</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-border">
          <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
            <h2 className="display text-3xl font-semibold sm:text-5xl">
              Bring your stack.
            </h2>
            <div className="mt-12 divide-y divide-border border-y border-border">
              {ADAPTERS.map((a) => (
                <div key={a.group} className="grid gap-3 py-5 sm:grid-cols-[160px_1fr]">
                  <p className="text-sm font-medium">{a.group}</p>
                  <ul className="flex flex-wrap gap-2">
                    {a.items.map((item) => (
                      <li
                        key={item}
                        className="rounded-md border border-border px-2.5 py-1 font-mono text-xs text-muted"
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-border">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-8 px-4 py-24 sm:px-6">
            <h2 className="display max-w-3xl text-4xl font-semibold sm:text-6xl">
              Your first agent is one folder away.
            </h2>
            <a
              href="/docs/quickstart"
              className="inline-flex h-11 items-center rounded-lg bg-accent px-5 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90"
            >
              Read the quickstart
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 text-sm text-muted sm:px-6">
          <span>loom</span>
          <a href="/docs" className="hover:text-foreground">
            Docs
          </a>
        </div>
      </footer>
    </div>
  );
}
