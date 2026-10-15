"use client";

import { useState } from "react";
import { Highlight } from "./highlight";

const FILES = [
  {
    path: "instructions.md",
    lang: "md",
    code: `You are the support agent for Acme.

Answer questions about orders and products.
Look orders up before answering; never guess a status.
Keep replies short. Offer a refund only when an
order is more than 10 days late.`,
  },
  {
    path: "agent.ts",
    lang: "ts",
    code: `import { defineAgent } from "useloom";
import { anthropic } from "@ai-sdk/anthropic";
import { supabaseTools, supabaseStore } from "useloom/supabase";

export default defineAgent({
  model: anthropic("claude-sonnet-5-5"),
  connectors: [supabaseTools({ tables: ["orders", "products"] })],
  store: supabaseStore(),
});`,
  },
  {
    path: "tools/refund.ts",
    lang: "ts",
    code: `import { tool } from "useloom";
import { z } from "zod";

export default tool({
  description: "Issue a refund for a late order",
  input: z.object({ orderId: z.string(), reason: z.string() }),
  run: async ({ orderId, reason }, ctx) => {
    // ctx.user is whoever is signed in to your app
    return payments.refund(orderId, { reason, by: ctx.user.id });
  },
});`,
  },
  {
    path: "app/chat.tsx",
    lang: "tsx",
    code: `"use client";
import { useAgent } from "useloom/react";
import { Chat } from "@/components/loom/chat";

export default function Support() {
  const agent = useAgent("support");
  return <Chat agent={agent} />;
}`,
  },
] as const;

export function AgentFiles() {
  const [active, setActive] = useState(0);
  const file = FILES[active];

  return (
    <div className="grid overflow-hidden rounded-xl border border-border bg-code md:grid-cols-[220px_1fr]">
      <div className="border-b border-border p-3 font-mono text-[13px] md:border-r md:border-b-0">
        <p className="px-2 pb-2 text-muted">agents/support/</p>
        <ul
          role="tablist"
          aria-label="Agent files"
          className="flex flex-wrap gap-1 md:flex-col"
        >
          {FILES.map((f, i) => (
            <li key={f.path}>
              <button
                role="tab"
                aria-selected={i === active}
                onClick={() => setActive(i)}
                className={`w-full rounded-md px-2 py-1.5 text-left transition-colors ${
                  i === active
                    ? "bg-subtle text-foreground"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {f.path}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <pre
        role="tabpanel"
        className="min-h-75 overflow-x-auto p-5 font-mono text-[13px] leading-6"
      >
        <code>
          <Highlight code={file.code} lang={file.lang} />
        </code>
      </pre>
    </div>
  );
}
