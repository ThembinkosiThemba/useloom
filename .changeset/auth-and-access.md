---
"useloom": minor
---

Typed callers and per-tool access.

- Declare your user type once with `declare module "useloom" { interface Register { user: ... } }`. `auth`, `access`, approval rules and every tool's `context.user` use it, and `auth` becomes required so `context.user` is never `null`.
- New `access` setting: `{ toolName: (user, ctx) => boolean }`. A tool the caller may not use is left out of the request, so the model never sees it and a call to it is refused.
- `auth` can throw a `Response` (for example a 403) to answer with it.
- `defineAgent` and `AgentConfig` are no longer generic over the user type (breaking for code that passed it explicitly).
