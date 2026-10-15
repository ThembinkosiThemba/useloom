# useloom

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
