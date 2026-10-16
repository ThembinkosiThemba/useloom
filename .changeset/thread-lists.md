---
"useloom": minor
---

List and delete threads.

- `Store` gains `list(prefix, { limit, before })` and `delete(key)` (breaking for custom stores). `memoryStore` and `sqliteStore` implement them; an existing SQLite file gets a `title` column filled in on first open.
- `GET ?threads` lists the caller's threads (agents with `auth` only) and `DELETE ?threadId=` deletes one.
- `useAgent(name, { listThreads: true })` returns `threads`, plus `openThread(id)` and `deleteThread(id)`. Without `auth` it lists the threads this browser started.
- Thread ids must be letters, numbers, `-` and `_`.
- New `threadTitle(messages)` helper for custom stores.
