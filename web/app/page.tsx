import Link from "next/link";
import { AgentFiles } from "./_components/agent-files";
import { AskLoom } from "./_components/ask-loom";
import { CopyCommand } from "./_components/copy-command";

const FEATURES = [
  {
    title: "Server to screen, one package",
    body: "defineAgent on the server, useAgent in React, and a single route between them. Streaming, tool calls and saved conversations work end to end with no glue code.",
  },
  {
    title: "Agents that know who's asking",
    body: "Every tool runs with the signed-in user, the thread and the request in hand. List a tool under approval and it waits for the user to approve before it runs.",
  },
  {
    title: "Conversations that stick",
    body: "One line saves every thread to a SQLite file. Refresh the page or restart the server and the conversation picks up where it left off. Nothing to install or host.",
  },
  {
    title: "Any model, no middleman",
    body: "Built on the AI SDK. Use any provider it supports, or your own. Model calls go straight to the provider you chose.",
  },
  {
    title: "Runs where your app runs",
    body: "Agents are web-standard Request and Response handlers: Next.js, Hono, Bun, Deno and edge runtimes, in the app you already have.",
  },
  {
    title: "Less to wire, less to learn",
    body: "A handful of functions and a folder per agent. Loom generates the wiring as you work, and stays out of the way when you need the AI SDK directly.",
  },
];

const STACK = [
  { group: "Models", items: ["Anthropic", "OpenAI", "Google", "Mistral", "OpenRouter", "Ollama", "Your own"] },
  { group: "Storage", items: ["SQLite", "In-memory"] },
  { group: "Data", items: ["Supabase", "Your own connectors"] },
  { group: "Frameworks", items: ["Next.js", "Hono", "Bun", "Deno", "Edge runtimes"] },
  { group: "UI", items: ["React"] },
];

const INCLUDED = [
  "Agent runtime and streaming",
  "One route for every agent",
  "React chat hook",
  "Saved threads in SQLite",
  "Per-user threads and auth",
  "Tool approvals",
  "Data connectors",
  "Agent folders and codegen",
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
            <a href="https://github.com/ThembinkosiThemba/useloom" className="transition-colors hover:text-foreground">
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
            The full-stack framework for AI agents.
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">
            The agent on your server, the chat in your UI, and your data in
            between, acting with your users&apos; permissions. One package, on
            any model, inside the app you already have.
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
            The agent, its tools, the route and the UI that talks to it, in one
            project.
          </p>
        </section>

        <section id="ask" className="border-t border-border">
          <div className="mx-auto max-w-3xl px-4 py-24 sm:px-6">
            <h2 className="display text-3xl font-semibold sm:text-5xl">Ask Loom.</h2>
            <p className="mt-4 mb-8 leading-relaxed text-muted">
              A Loom agent that reads the docs to answer how to use Loom. One
              agent folder, two tools, and the route and hook shown above.
            </p>
            <AskLoom />
          </div>
        </section>

        <section className="border-t border-border">
          <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
            <h2 className="display max-w-2xl text-3xl font-semibold sm:text-5xl">
              From the model to the message box.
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
                Loom gets an agent from your server to your users and stops
                there. No workflow engine, no hosted platform to adopt. Everything
                else you build on top with the AI SDK and the tools you already
                use, and anything you don&apos;t import is never bundled.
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
              {STACK.map((a) => (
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
              Ship an agent your users can actually talk to.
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
