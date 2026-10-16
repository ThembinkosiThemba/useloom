# My Loom app

Built with [Loom](https://loom.mkhonta.com), the full-stack framework for AI agents.

## Run it

1. Copy `.env.example` to `.env.local` and add your API key.
2. Start the dev server and open http://localhost:3000:

   ```bash
   npm run dev
   ```

## Where things live

```
agents/assistant/
  instructions.md      what the agent does
  agent.ts             model, store, auth, connectors
  tools/               tools: a default export is named after its file; named exports by name
app/api/agents/[name]/route.ts   serves every agent
app/page.tsx                     the chat UI (useAgent)
```

Add an agent by adding a folder to `agents/`; it is served at `/api/agents/<folder>`.

Docs: https://loom.mkhonta.com/docs
