---
"useloom": minor
---

Tools are now plain AI SDK tools (breaking).

- `tool()` takes `inputSchema` and `execute(input, { context })`, the AI SDK's own shape, and returns an AI SDK tool. `context` holds `user`, `threadId` and `request`.
- Any AI SDK tool works in `tools/`, `tools` and connectors: `ai`'s `tool()`, provider tools such as web search, and MCP tools.
- Approval moves off the tool: list tools in the agent's `approval` setting. Connectors can set defaults with `connector(name, tools, { approval })`; Supabase writes still ask by default.
- The agent is built once instead of on every request.

Migrate a tool by renaming `input` to `inputSchema` and `run: async (input, ctx)` to `execute: async (input, { context })`, and move `approval: true` to `approval: { toolName: true }` in `agent.ts`.
