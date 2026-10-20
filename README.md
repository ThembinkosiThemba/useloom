# Loom

**The full-stack framework for AI agents.** Markdown for instructions, TypeScript for tools. Loom handles the server, streaming, storage, and data access, on any model, deployed anywhere.

[![npm](https://img.shields.io/npm/v/useloom)](https://www.npmjs.com/package/useloom) [![CI](https://github.com/ThembinkosiThemba/useloom/actions/workflows/ci.yml/badge.svg)](https://github.com/ThembinkosiThemba/useloom/actions/workflows/ci.yml)

```
agents/support/
  instructions.md      what the agent does
  agent.ts             model, connectors, store
  tools/
    lookup-order.ts    a tool: lookupOrder
    billing/           folders to organize, and toolsets loaded on demand
      refunds.ts       several tools in one file, by export name
```

> **Status:** Loom is in early development. APIs may change before 1.0.

## Why Loom

- **An agent is a folder.** Drop files into `agents/` and each agent gets an HTTP endpoint and a client hook. No route boilerplate per agent.
- **Any model.** Built on the [AI SDK](https://ai-sdk.dev). Every AI SDK provider works, and so does your own. Model calls never route through a service you didn't choose.
- **Approvals and usage built in.** Mark any tool `approval: true` and it waits for the user. Every reply carries its token usage, model, and timing.
- **Conversations that stick. `sqliteStore()` saves every thread to a SQLite file, and `useAgent` restores it after a refresh or restart. Nothing to install.
- **Your data, safely.** Connectors expose external systems as tools. The Supabase connector is allowlisted, read-only by default, reads its schema from your database, and runs with the signed-in user's credentials. It refuses tables and clients that row level security would not protect.
- **Web standards.** Every agent is a `Request → Response` handler, so it runs in Next.js, TanStack Start, Hono, Bun, Deno, and edge runtimes.
- **Small on purpose.** Retrieval, embeddings, evals, and workflow engines stay out of the core. Build them on top with the AI SDK.

## Quick start

Create a new app:

```bash
npx useloom@latest create my-app
```

It asks for a model provider (Anthropic, OpenAI, or Google), creates a Next.js app with one agent, a chat page, and the route that serves it, and installs dependencies. Then:

```bash
cd my-app
cp .env.example .env.local   # add your API key
npm run dev
```

Skip the prompts with `--provider openai --yes`; add `--no-install` or `--no-git` to skip those steps.

### Add Loom to an existing Next.js app

Using TanStack Start? Follow the [quickstart](https://loom.mkhonta.com/docs/quickstart#tanstack-start): the `loom()` Vite plugin and `useloom/tanstack` replace step 3's `withLoom` and route.

Install Loom, the AI SDK, and the provider you want:

```bash
npm i useloom ai @ai-sdk/react @ai-sdk/anthropic zod
```

**1. Write an agent.**

```md
<!-- agents/support/instructions.md -->
You are the support agent for Acme. Look orders up before answering; never guess a status.
```

```ts
// agents/support/agent.ts
import { anthropic } from "@ai-sdk/anthropic";
import { defineAgent } from "useloom";

export default defineAgent({
  model: anthropic("claude-sonnet-5-5"),
});
```

**2. Give it a tool.** The file name becomes the tool name (`lookupOrder`).

```ts
// agents/support/tools/lookup-order.ts
import { tool } from "useloom";
import { z } from "zod";

export default tool({
  description: "Look up an order by its id",
  input: z.object({ id: z.string() }),
  run: async ({ id }, ctx) => db.orders.find(id), // ctx has the user, thread, and request
});
```

**3. Wire up Next.js.** `withLoom` turns `agents/` into a registry at `.loom/agents.ts` and keeps it current while you develop.

```ts
// next.config.ts
import { withLoom } from "useloom/next/plugin";

export default withLoom({});
```

```ts
// app/api/agents/[name]/route.ts
import { createRouteHandler } from "useloom/next";
import { agents } from "@/.loom/agents";

export const { GET, POST, DELETE } = createRouteHandler(agents);
```

Add `.loom/` to your `.gitignore`.

**4. Chat from the client.**

```tsx
"use client";
import { useAgent } from "useloom/react";

export function SupportChat() {
  const { messages, sendMessage, status } = useAgent("support");
  // render messages; call sendMessage({ text }) on submit
}
```

Set `ANTHROPIC_API_KEY` in `.env.local`, run `next dev`, and you have a working agent.

Using TanStack Start or another Vite app? Add `loom()` from `useloom/vite` to your Vite plugins and serve agents with `createRouteHandler` from `useloom/tanstack`. Anywhere else, run `npx loom dev` beside your dev server and `npx loom gen` before your build, then serve agents with `createAgentHandler(agents)` from `useloom`.

## Packages

Loom ships as one package, `useloom`, with separate entry points. Anything you don't import is never bundled.

| Import | Provides |
| --- | --- |
| `useloom` | `defineAgent`, `tool`, `connector`, `memoryStore`, `createAgentHandler` |
| `useloom/next` | `createRouteHandler`: one route for every agent |
| `useloom/next/plugin` | `withLoom`: registry generation inside `next dev` and `next build` |
| `useloom/tanstack` | `createRouteHandler`: one TanStack Start server route for every agent |
| `useloom/vite` | `loom()`: registry generation inside `vite dev` and `vite build` |
| `useloom/react` | `useAgent`: chat hook built on the AI SDK's `useChat` |
| `useloom/sqlite` | `sqliteStore`: threads saved in a SQLite file |
| `useloom/supabase` | `supabaseTools`: Supabase connector |
| `loom` (CLI) | `loom create`, `loom gen`, `loom dev` |

## Resources

| | |
| --- | --- |
| **Documentation** | [loom.mkhonta.com/docs](https://loom.mkhonta.com/docs) (source in [`docs/content`](docs/content)) |
| **Quickstart** | [loom.mkhonta.com/docs/quickstart](https://loom.mkhonta.com/docs/quickstart) |
| **Example app** | A Next.js app with two agents, one on Anthropic and one on Google: [`examples/next`](examples/next) |
| **Source** | The framework package: [`packages/useloom`](packages/useloom) |
| **Changes** | Pending release notes: [`.changeset`](.changeset) |
| **npm** | [`useloom`](https://www.npmjs.com/package/useloom) |

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for how to report bugs, set up the workspace, and open a pull request.

## License

[MIT](LICENSE)
