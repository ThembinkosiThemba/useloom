---
"useloom": patch
---

Your app decides who the caller is and whose threads are whose. Agents get per-request state, a model chosen per request, lifecycle hooks, and `agent.run()` for server-side runs.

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
