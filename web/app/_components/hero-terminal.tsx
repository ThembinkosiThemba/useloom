"use client";

import { SquareTerminal } from "lucide-react";
import { useState } from "react";
import { Highlight, Window } from "./ui";

// Mirrors `loom create` (packages/useloom/src/create.ts and cli.ts): its prompts, output and the
// agent it writes for each provider.
const PROVIDERS = {
  anthropic: {
    label: "Anthropic",
    pkg: "@ai-sdk/anthropic",
    factory: "anthropic",
    model: "claude-sonnet-5-5",
    env: "ANTHROPIC_API_KEY",
  },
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
      <Window title="Terminal" icon={SquareTerminal}>
        <pre className="flex-1 overflow-x-auto p-5 font-mono text-[13px] leading-6">
          <code>
            <span className="text-muted">$ </span>
            npx useloom@latest create my-app
            {"\n"}
            <span className="text-muted">
              Model provider? anthropic / openai / google (anthropic){" "}
            </span>
            {id}
            {"\n\n"}
            <span className="text-success">✓</span> Created my-app with{" "}
            {p.label}.{"\n"}
            <span className="text-muted">
              Installing dependencies with npm...
            </span>
            {"\n"}
            <span className="text-success">✓</span> Initialized a git
            repository.{"\n\n"}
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
