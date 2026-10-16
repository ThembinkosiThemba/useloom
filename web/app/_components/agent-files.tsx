"use client";

import { useState } from "react";
import { Highlight } from "./highlight";
import { Icon } from "./icon";
import { Window } from "./window";

// A tree, top to bottom: folders are labels, files are tabs.
const TREE = [
  { folder: "agents/support", depth: 0 },
  {
    depth: 1,
    name: "instructions.md",
    note: "What the agent is for, in plain words.",
    lang: "md",
    code: `You are the support agent for Acme.

Look orders up before answering; never guess a status.
Offer a refund only when an order is more than
10 days late. Keep replies short.`,
  },
  {
    depth: 1,
    name: "agent.ts",
    note: "The model, who may call it, and where threads live.",
    lang: "ts",
    code: `import { anthropic } from "@ai-sdk/anthropic";
import { defineAgent } from "useloom";
import { sqliteStore } from "useloom/sqlite";
import { getUser } from "@/lib/auth";

export default defineAgent({
  model: anthropic("claude-sonnet-5-5"),
  auth: (request) => getUser(request), // your app's session, typed in every tool
  store: sqliteStore(),                // conversations survive restarts
  approval: { refund: true },          // the user approves each refund first
});`,
  },
  { folder: "tools", depth: 1 },
  {
    depth: 2,
    name: "refund.ts",
    note: "One file per tool. The file name is the tool name.",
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
  { folder: "app", depth: 0 },
  {
    depth: 1,
    name: "api/agents/[name]/route.ts",
    note: "One route serves every agent in agents/.",
    lang: "ts",
    code: `import { createRouteHandler } from "useloom/next";
import { agents } from "@/.loom/agents"; // generated as you add agents

export const { GET, POST, DELETE } = createRouteHandler(agents);`,
  },
  {
    depth: 1,
    name: "layout.tsx",
    note: "The agent on screen: a panel docked beside your product.",
    lang: "tsx",
    code: `import { AgentPanel, AgentTrigger } from "useloom/ui";

export default function Layout({ children }) {
  return (
    <>
      <nav>
        <a href="/orders">Orders</a>
        <AgentTrigger agent="support">Ask support</AgentTrigger>
      </nav>
      {children}
      <AgentPanel agent="support" launcher={false} />
    </>
  );
}`,
  },
] as const;

type File = Extract<(typeof TREE)[number], { name: string }>;
const FILES = TREE.filter((n): n is File => "name" in n);

export function AgentFiles() {
  const [active, setActive] = useState<File>(FILES[1]);
  const path = (file: File) => {
    // Rebuild the path from the folders above it, for the title bar.
    const i = TREE.indexOf(file);
    const folders: string[] = [];
    let depth: number = file.depth;
    for (let j = i - 1; j >= 0 && depth > 0; j--) {
      const node = TREE[j];
      if ("folder" in node && node.depth < depth) {
        folders.unshift(node.folder);
        depth = node.depth;
      }
    }
    return [...folders, file.name].join("/");
  };

  return (
    <div className="grid overflow-hidden rounded-xl border border-border bg-code md:grid-cols-[260px_1fr]">
      <div className="border-b border-border p-3 font-mono text-[13px] md:border-r md:border-b-0">
        <p className="flex items-center gap-2 px-2 pb-2 text-muted">
          <Icon name="folder_open" size={16} />
          your-app
        </p>
        <ul role="tablist" aria-label="Project files" aria-orientation="vertical">
          {TREE.map((node) =>
            "folder" in node ? (
              <li
                key={node.folder}
                role="presentation"
                className="flex items-center gap-2 py-1.5 pr-2 text-muted"
                style={{ paddingLeft: 8 + (node.depth + 1) * 14 }}
              >
                <Icon name="folder" size={16} filled />
                {node.folder}/
              </li>
            ) : (
              <li key={node.name} role="presentation">
                <button
                  type="button"
                  role="tab"
                  aria-selected={node === active}
                  onClick={() => setActive(node)}
                  className={`flex w-full items-center gap-2 rounded-md py-1.5 pr-2 text-left transition-colors ${
                    node === active ? "bg-subtle text-foreground" : "text-muted hover:text-foreground"
                  }`}
                  style={{ paddingLeft: 8 + (node.depth + 1) * 14 }}
                >
                  <Icon name="description" size={16} />
                  <span className="truncate">{node.name}</span>
                </button>
              </li>
            ),
          )}
        </ul>
      </div>
      <Window title={path(active)} className="rounded-none border-0" actions={<span className="hidden font-sans sm:inline">{active.note}</span>}>
        <pre role="tabpanel" className="min-h-80 overflow-x-auto p-5 font-mono text-[13px] leading-6">
          <code>
            <Highlight code={active.code} lang={active.lang} />
          </code>
        </pre>
      </Window>
    </div>
  );
}
