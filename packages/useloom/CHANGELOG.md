# useloom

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
