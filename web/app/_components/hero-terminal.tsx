"use client";

import { useState } from "react";
import { Highlight } from "./highlight";
import { Window } from "./window";

// Mirrors `loom create` (packages/useloom/src/create.ts and cli.ts): its prompts, output and the
// agent it writes for each provider.
const PROVIDERS = {
  anthropic: { label: "Anthropic", pkg: "@ai-sdk/anthropic", factory: "anthropic", model: "claude-sonnet-5-5", env: "ANTHROPIC_API_KEY" },
  openai: { label: "OpenAI", pkg: "@ai-sdk/openai", factory: "openai", model: "gpt-5.6", env: "OPENAI_API_KEY" },
  google: { label: "Google", pkg: "@ai-sdk/google", factory: "google", model: "gemini-3.8-flash", env: "GOOGLE_GENERATIVE_AI_API_KEY" },
} as const;
type Provider = keyof typeof PROVIDERS;

export function HeroTerminal() {
  const [id, setId] = useState<Provider>("anthropic");
  const p = PROVIDERS[id];

  const agent = `import { ${p.factory} } from "${p.pkg}";
import { defineAgent } from "useloom";
import { sqliteStore } from "useloom/sqlite";

export default defineAgent({
  model: ${p.factory}("${p.model}"),
  store: sqliteStore(), // threads saved to .loom/loom.db
  commands: {
    help: { description: "What can you do?", prompt: "..." },
  },
});`;

  return (
    <div className="grid gap-3 text-left lg:grid-cols-[1.1fr_1fr]">
      <Window
        title="Terminal"
        icon="terminal"
        actions={
          <div role="radiogroup" aria-label="Model provider" className="-mr-2 flex gap-0.5">
            {(Object.keys(PROVIDERS) as Provider[]).map((key) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={id === key}
                onClick={() => setId(key)}
                className={`rounded-md px-2 py-1 font-sans transition-colors ${
                  id === key ? "bg-subtle text-foreground" : "hover:text-foreground"
                }`}
              >
                {PROVIDERS[key].label}
              </button>
            ))}
          </div>
        }
      >
        <pre className="flex-1 overflow-x-auto p-5 font-mono text-[13px] leading-6">
          <code>
            <span className="text-muted">$ </span>
            npx useloom@latest create my-app
            {"\n"}
            <span className="text-muted">Model provider? anthropic / openai / google (anthropic) </span>
            {id}
            {"\n\n"}
            <span className="text-success">✓</span> Created my-app with {p.label}.{"\n"}
            <span className="text-muted">Installing dependencies with npm...</span>
            {"\n"}
            <span className="text-success">✓</span> Initialized a git repository.{"\n\n"}
            Next steps:{"\n"}
            {"  "}cd my-app{"\n"}
            {"  "}cp .env.example .env.local{"  "}
            <span className="tok-c"># then add your {p.env}</span>
            {"\n"}
            {"  "}npm run dev
          </code>
        </pre>
      </Window>
      <Window title="my-app/agents/assistant/agent.ts">
        <pre className="flex-1 overflow-x-auto p-5 font-mono text-[13px] leading-6">
          <code>
            <Highlight code={agent} lang="ts" />
          </code>
        </pre>
      </Window>
    </div>
  );
}
