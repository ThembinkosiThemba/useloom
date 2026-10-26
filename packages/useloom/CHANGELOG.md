# useloom

## 0.6.5

### Patch Changes

- bbb491f: Your app decides who the caller is and whose threads are whose. Agents get per-request state, a model chosen per request, lifecycle hooks, and `agent.run()` for server-side runs.
  
  **The caller is yours.** `auth` returns any object, with no `id` required: whatever your tools, `access` rules and `owner` need, such as `{ userId, workspaceId, role }`. Register its type once with `interface Register { user: ... }`.
  
  **`owner` keeps threads apart.** `owner: (user) => string` gives the key that threads are saved, loaded, listed and deleted under, e.g. `` (u) => `${u.workspaceId}:${u.userId}` `` for one list per person per workspace. An agent with `auth` and a `store` must set it, or Loom refuses to start it. Public agents (no `auth`) work as before: threads by id, never listed on the server.
  
  **Workspace routes.** Serve agents from a route with more segments, such as `app/api/w/[workspace]/agents/[name]/route.ts`; `createRouteHandler` reads only `name`, and `auth` reads and checks the rest. `useAgent` and the layouts remember the current thread per `api` endpoint, so each workspace resumes its own conversation, and take a `headers` option sent with every request.
  
  **`state`.** A hook that runs once per reply, after the request is checked, and returns your own values (a run id, a sandbox, a redactor). They reach every tool as `context.state`, and `model`, `context`, approval rules and hooks. Register its type with `interface Register { state: ... }`. Throw a `Response` to answer with it.
  
  **A model per request.** `model` can be `(ctx) => model`, for example the model the user chose in their settings. Each reply's metadata names the model that answered.
  
  **Lifecycle hooks.** `onStepEnd`, `onToolExecutionStart`, `onToolExecutionEnd`, `onEnd` (once per reply whose `state` ran, with `completed`, `failed` or `aborted`, after the thread is saved) and `onError` (return the message the user sees). Each gets the tool context. A hook that throws is logged and never breaks the reply.
  
  **`agent.run()`.** Runs an agent on the server as a user you name, without a request or `auth`: briefings, evals, a job waking a thread. Same `owner`, `access`, `state`, hooks and store as a chat. Resolves with `{ threadId, status, message, text, messages }`.
  
  **Upgrading (breaking).**
  
  1. Agents with `auth` and a `store` need `owner`. To keep existing threads, use `owner: (user) => user.id`, the key Loom used before.
  2. `context.request` is optional (it is absent in `agent.run`). Read what you need in `auth` and use `context.user` instead, or check it.
  3. `access` rules, connector `instructions`, mention `search`/`resolve` and command prompts get the caller context without `state`; they run before it.
  4. Supabase: `ownerId` is required when any table has an owner column (it no longer defaults to `ctx.user.id`), and `client` gets the caller context, so build it from what `auth` returned, e.g. its access token.
  5. Without a registered user type, `context.user` is `Record<string, unknown> | null` instead of `{ id: string } | null`.
  6. The browser's remembered thread for a custom `api` is now kept per endpoint; the default endpoint keeps its key.

## 0.6.4

### Patch Changes

- The Supabase connector reads your schema from the database and only runs when row level security protects the caller's rows.
  
  **Schema from the database.** List the tables; Loom reads their columns, types, foreign keys and descriptions (`COMMENT ON TABLE` / `COMMENT ON COLUMN`) and gives them to the model in the agent's instructions. A migration that adds or changes a column reaches the agent without editing `agent.ts`. The schema is read once per server start in production, and every few seconds in development. Per table, `description` and `columns` are still available, to override a comment or hide columns.
  
  **Strict access to the caller's data.** `supabaseTools` refuses to run, and the request answers 500 naming every problem, when:
  
  - a listed table has row level security turned off
  - a listed view does not have `security_invoker = true` (a view without it ignores RLS)
  - a listed table is a materialized view or foreign table, which cannot have RLS
  - the client uses a secret or service-role key, or its role bypasses RLS
  - the agent has `auth` but the client is not signed in
  
  **Owner columns.** `owner: "user_id"` (for every table, or per table, with `owner: false` to opt out) filters every read and update to the caller and sets the column on every insert, on top of your RLS policies. A row for another user is refused, and updates cannot change the owner.
  
  **Connector instructions.** `connector(name, tools, { instructions })` adds per-request text to the agent's instructions. Throwing from it fails the request before the model runs.
  
  **Upgrading (breaking for Supabase users).**
  
  1. Add the `loom_describe` function as a migration. The SQL is exported as `supabaseDescribeSQL` from `useloom/supabase`:
     `node -e 'import("useloom/supabase").then((m) => console.log(m.supabaseDescribeSQL))' > supabase/migrations/<timestamp>_loom_describe.sql`
  2. Turn on RLS for every listed table, and set `security_invoker = true` on every listed view.
  3. Remove `columns` lists that only described the schema, and move descriptions into `COMMENT ON` statements if you like.
  4. Pass a client made with the publishable (anon) key and the user's session.

## 0.6.3

### Patch Changes

- Support TanStack Start and other Vite apps. `useloom/vite` adds `loom()`, a Vite plugin that keeps the agent registry current in `vite dev` and writes it before `vite build`. `useloom/tanstack` adds `createRouteHandler(agents)` for a single `/api/agents/$name` server route. `createAgentHandler(agents)` from `useloom` serves agents by name from any `Request`/`Response` server, and the Next.js route handler is now built on it.

## 0.6.2

### Patch Changes

- Agent structure for products that grow:
  
  - **Grouped tools.** `tools/` can have folders, and a file can export several tools: each named export that is a tool is named by its export (like `GET` and `POST` in a Next.js route). A default export is still named after its file, and an `index.ts` after its folder. Folders never change a name. A tools file that exports no tools, or two files defining the same name, fail at startup with both paths.
  - **Rules on the tool.** `tool({ ..., approval, access })`: approval typed by the tool's input, access by your user type. The agent's `approval` and `access` maps override them by name.
  - **Toolsets.** `toolsets: { billing: { description } }` keeps a group of tools out of each call until the model loads it with the built-in `loadTools` tool; without `tools`, a toolset takes the tools under `tools/<name>/`. Loaded toolsets stay loaded for the thread. The layouts hide `loadTools` calls.
  - **Shared tools.** Re-export tools from `agents/_shared/` (or anywhere) in an agent's `tools/`.
  - **Per-request context.** `context: (ctx) => string` adds what the model should know about this request to the instructions. `ctx.client` is what the browser sent with `useAgent`'s or a layout's new `context` prop (JSON, up to 8 KB, a hint only).
  - **Typed client.** The registry now declares each agent's tools, so `useAgent("name")` checks the name and types tool calls by input and output. `AgentChat`'s `agent` prop is checked too.
  - **Agent icon.** The default mark is now a terminal prompt instead of a spark. A panel's or widget's `icon` (any element: Lucide, Material Symbols, your own) is also used by its `AgentTrigger`s that have no icon of their own, sized to the trigger.
  
  `fromFolder` now takes tool modules (`tools: [{ path, module }]`); the registry `loom gen` writes uses the new form, so regenerate it (`withLoom` does this on start).

## 0.6.1

### Patch Changes

- 76d7d57: A new composer for the layouts, with voice, attachments, @ mentions and / commands, all configured on the agent.
  
  - The message box is a rounded input with attach, mic, and an arrow-up send button that turns into stop while a reply streams.
  - `mentions: { search, resolve }` on the agent: "@" suggests things from your app, searched on the server with the caller. `resolve` gives the model each mention's context.
  - `commands: { name: { description, prompt } }` on the agent: "/" lists them, and each one becomes the prompt the model gets (a prompt function can do server work first). `/new` is built in, and the layouts' `onCommand` handles commands in the browser.
  - Attachments are on by default (images, PDF, text, 10 MB): pick, paste or drop. `attachments: { accept, maxBytes }` or `false` on the agent. The server checks every file and only takes inline files.
  - Voice: the mic uses the browser's dictation, or the agent's `transcription` model when one is set.
  - `useAgent` adds `send({ text, files, mentions, command })`, `searchMentions`, `transcribe`, and `composer` (with `composer: true`). New endpoints: `GET ?config`, `GET ?mentions=`, `POST ?transcribe`.
  - Fixes from browser testing: on phones the widget's launcher no longer covers the send button, and the message box has a lighter focus style.
  - Openers: `<AgentTrigger agent="...">` and `useAgentOpener(id)` open a panel or widget from anywhere (navigation, toolbars); `launcher={false}` hides Loom's floating button on both. The widget can sit in a top corner.
  - The launcher uses an agent icon instead of a chat bubble (`AgentIcon`, exported); `icon` replaces it.
  - No more console errors for normal answers: without `auth` or a store, `GET ?threads` answers `{ threads: null }`, and without a store `GET ?threadId=` answers `{ messages: [], stored: false }`.
  - Loom's styles now sit in `@layer components.loom`, between a reset and utility classes: Tailwind utility classes on Loom's components win, as well as any plain CSS.
  - The panel takes focus when it opens, so Escape closes it right away; a suggestion that starts with "/" runs the command.

## 0.6.0

### Minor Changes

- f756915: Agent layouts in `useloom/ui`: `AgentPanel` (docked to the side of the page), `AgentWidget` (a floating launcher and chat window) and `AgentInline` (fills its container), all built on `AgentChat`.
  
  - Streaming replies, tool calls, approvals, past chats, suggestions, and a stop button, with keyboard shortcuts and focus handling.
  - Replies render with Streamdown, an optional peer dependency: install `streamdown` to use `useloom/ui`.
  - No CSS import and no Tailwind setup. Styles ship inside the components in a CSS layer (your styles always win), including Streamdown's classes compiled and scoped to the chat. Theme with `--loom-*` variables; light and dark follow the system or a `dark` class.
  - `renderTool`, `renderText` and `labels` customize them without ejecting.
  
  `loom create` now starts with an `AgentPanel` in the root layout.
- f756915: Typed callers and per-tool access.
  
  - Declare your user type once with `declare module "useloom" { interface Register { user: ... } }`. `auth`, `access`, approval rules and every tool's `context.user` use it, and `auth` becomes required so `context.user` is never `null`.
  - New `access` setting: `{ toolName: (user, ctx) => boolean }`. A tool the caller may not use is left out of the request, so the model never sees it and a call to it is refused.
  - `auth` can throw a `Response` (for example a 403) to answer with it.
  - `defineAgent` and `AgentConfig` are no longer generic over the user type (breaking for code that passed it explicitly).
- ff95158: With a store, the server owns the conversation.
  
  - The client sends only its newest message (`{ id, message }`); the server loads the rest from the store. History a client sends is no longer saved, so earlier turns and tool results cannot be rewritten.
  - Continuing after an approval takes only the user's answer from the client. The tool call, its input and its signature come from the stored thread.
  - Sending a user message that already exists replaces it and drops what followed (edit and regenerate).
  - `useAgent` sends only the newest message once it knows the agent stores threads. Agents without a store work as before.
- f756915: List and delete threads.
  
  - `Store` gains `list(prefix, { limit, before })` and `delete(key)` (breaking for custom stores). `memoryStore` and `sqliteStore` implement them; an existing SQLite file gets a `title` column filled in on first open.
  - `GET ?threads` lists the caller's threads (agents with `auth` only) and `DELETE ?threadId=` deletes one.
  - `useAgent(name, { listThreads: true })` returns `threads`, plus `openThread(id)` and `deleteThread(id)`. Without `auth` it lists the threads this browser started.
  - Thread ids must be letters, numbers, `-` and `_`.
  - New `threadTitle(messages)` helper for custom stores.
- ff95158: Tools are now plain AI SDK tools (breaking).
  
  - `tool()` takes `inputSchema` and `execute(input, { context })`, the AI SDK's own shape, and returns an AI SDK tool. `context` holds `user`, `threadId` and `request`.
  - Any AI SDK tool works in `tools/`, `tools` and connectors: `ai`'s `tool()`, provider tools such as web search, and MCP tools.
  - Approval moves off the tool: list tools in the agent's `approval` setting. Connectors can set defaults with `connector(name, tools, { approval })`; Supabase writes still ask by default.
  - The agent is built once instead of on every request.
  
  Migrate a tool by renaming `input` to `inputSchema` and `run: async (input, ctx)` to `execute: async (input, { context })`, and move `approval: true` to `approval: { toolName: true }` in `agent.ts`.

## 0.5.1

### Patch Changes

- Fix useAgent breaking prerender under Next.js cacheComponents

## 0.5.0

### Minor Changes

- Add tool approvals and per-reply usage metadata

## 0.4.0

### Minor Changes

- Add tool approvals and per-reply usage metadata

## 0.3.0

### Minor Changes

- Add sqliteStore and resume conversations in useAgent after refresh

## 0.2.0

### Minor Changes

- Add loom create: scaffold a new Next.js app with Anthropic, OpenAI, or Google

## 0.1.0

### Minor Changes

- 520fcee: First release.
  
  - `defineAgent` with a web-standard `fetch` handler, an `auth` hook with per-user thread scoping, and `memoryStore`.
  - `tool` with per-request context (user, thread, request), and `connector` for packaging tools.
  - Agent folders (`instructions.md`, `agent.ts`, `tools/`) turned into a registry by the `loom gen` / `loom dev` CLI.
  - `useloom/next`: `createRouteHandler` serves every agent from one route.
  - `useloom/next/plugin`: `withLoom` keeps the registry current inside `next dev` and writes it before `next build`.
  - `useloom/react`: `useAgent` chat hook.
  - `useloom/supabase`: `supabaseTools` connector with allowlisted tables, per-request clients so RLS applies, and opt-in writes.
