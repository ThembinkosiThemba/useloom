"use client";

import { useState } from "react";
import { Highlight } from "./highlight";

const FILES = [
  {
    path: "agents/support/instructions.md",
    lang: "md",
    code: `You are the support agent for Acme.

Look orders up before answering; never guess a status.
Offer a refund only when an order is more than
10 days late. Keep replies short.`,
  },
  {
    path: "agents/support/agent.ts",
    lang: "ts",
    code: `import { anthropic } from "@ai-sdk/anthropic";
import { defineAgent } from "useloom";
import { sqliteStore } from "useloom/sqlite";
import { getUser } from "@/lib/auth";

export default defineAgent({
  model: anthropic("claude-sonnet-5-5"),
  auth: (request) => getUser(request), // threads are scoped per user
  store: sqliteStore("data/loom.db"),  // conversations survive restarts
  approval: { refund: true },          // the user approves each refund first
});`,
  },
  {
    path: "agents/support/tools/refund.ts",
    lang: "ts",
    code: `import { tool } from "useloom";
import { z } from "zod";

export default tool({
  description: "Issue a refund for a late order",
  inputSchema: z.object({ orderId: z.string(), reason: z.string() }),
  execute: async ({ orderId, reason }, { context }) => {
    // context.user is whoever is signed in to your app
    return payments.refund(orderId, { reason, by: context.user.id });
  },
});`,
  },
  {
    path: "app/api/agents/[name]/route.ts",
    lang: "ts",
    code: `import { createRouteHandler } from "useloom/next";
import { agents } from "@/.loom/agents";

// One route serves every agent in agents/.
export const { GET, POST, DELETE } = createRouteHandler(agents);`,
  },
  {
    path: "app/support/chat.tsx",
    lang: "tsx",
    code: `"use client";
import { useAgent } from "useloom/react";

export function SupportChat() {
  // Resumes the saved conversation after a refresh.
  const { messages, sendMessage, status, newThread } = useAgent("support");

  return (
    <Chat
      messages={messages}
      busy={status === "streaming"}
      onSend={(text) => sendMessage({ text })}
      onNewChat={newThread}
    />
  );
}`,
  },
] as const;

export function AgentFiles() {
  const [active, setActive] = useState(0);
  const file = FILES[active];

  return (
    <div className="grid overflow-hidden rounded-xl border border-border bg-code md:grid-cols-[280px_1fr]">
      <div className="border-b border-border p-3 font-mono text-[13px] md:border-r md:border-b-0">
        <p className="px-2 pb-2 text-muted">your-app/</p>
        <ul
          role="tablist"
          aria-label="Project files"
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
