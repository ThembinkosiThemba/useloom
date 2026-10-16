---
"useloom": minor
---

With a store, the server owns the conversation.

- The client sends only its newest message (`{ id, message }`); the server loads the rest from the store. History a client sends is no longer saved, so earlier turns and tool results cannot be rewritten.
- Continuing after an approval takes only the user's answer from the client. The tool call, its input and its signature come from the stored thread.
- Sending a user message that already exists replaces it and drops what followed (edit and regenerate).
- `useAgent` sends only the newest message once it knows the agent stores threads. Agents without a store work as before.
