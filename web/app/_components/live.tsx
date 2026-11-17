"use client";

import { LoomInteractionCard } from "@/components/loom/interaction";
import { LoomActivityLine, LoomErrorNotice } from "@/components/loom/status";
import { LoomThread } from "@/components/loom/thread";
import { LoomToolCard } from "@/components/loom/tool";
import { LoomProvider } from "@/lib/loom/context";
import type { LoomInteraction, LoomToolPart } from "@/lib/loom/types";
import { useDemoChat } from "./demo-chat";

/** The hero's live conversation: the real `LoomThread`, driven by a scripted chat. */
export function LiveThread() {
  const chat = useDemoChat();
  return (
    <div className="h-[580px] overflow-hidden rounded-2xl text-left shadow-loom ring-1 ring-loom-border">
      <LoomThread
        chat={chat}
        title="Support"
        composer={{ placeholder: "Ask the demo agent…" }}
        empty={{ title: "How can I help?", suggestions: ["Where is my order?", "Change my address"] }}
      />
    </div>
  );
}

const TOOLS: { part: LoomToolPart }[] = [
  {
    part: { type: "tool", callId: "t1", kind: "tool", name: "search_docs", label: "Search docs", state: "streaming", inputText: '{ "query": "rotate api keys' },
  },
  {
    part: {
      type: "tool",
      callId: "t2",
      kind: "tool",
      name: "get_invoice",
      label: "Get invoice INV-0091",
      state: "completed",
      input: { id: "INV-0091" },
      output: { amount: "$1,240.00", due: "2026-12-01", status: "open" },
    },
  },
  {
    part: {
      type: "tool",
      callId: "t3",
      kind: "tool",
      name: "sync_crm",
      label: "Sync contacts",
      state: "failed",
      input: { since: "2026-11-01" },
      error: { code: "UNAUTHORIZED", message: "The CRM token has expired.", hint: "Reconnect the CRM in Settings → Integrations." },
    },
  },
];

const QUESTION: LoomInteraction = {
  interactionId: "q1",
  status: "open",
  request: {
    kind: "question",
    prompt: "Which plan should I move the team to?",
    display: "select",
    options: [
      { id: "team", label: "Team", description: "$12 per seat, up to 50 seats" },
      { id: "business", label: "Business", description: "$24 per seat, SSO and audit log" },
      { id: "enterprise", label: "Enterprise", description: "Custom contract" },
    ],
    initialOptionId: "business",
  },
};

const SIGN_IN: LoomInteraction = {
  interactionId: "s1",
  status: "open",
  request: {
    kind: "sign-in",
    prompt: "Connect GitHub so I can open the pull request.",
    signIn: { name: "github", displayName: "GitHub", userCode: "WDJB-MJHT", url: "https://github.com/login/device" },
  },
};

const SETTLED: LoomInteraction = {
  interactionId: "a1",
  status: "settled",
  outcome: "accepted",
  answer: { optionId: "approve" },
  request: {
    kind: "approval",
    prompt: "Delete the 3 draft invoices?",
    options: [
      { id: "approve", label: "Delete", style: "danger" },
      { id: "deny", label: "Keep them" },
    ],
  },
};

/** Every kind of part eve streams, rendered by the kit with sample data. */
export function PartsGallery() {
  return (
    <LoomProvider respond={async () => undefined}>
      <div className="flex flex-col gap-16 text-left">
        <Group title="Tool calls" body="Every state of a call, from input streaming in to its result or error. Swap in your own UI for any tool.">
          <div className="flex flex-col gap-2.5">
            {TOOLS.map(({ part }) => (
              <LoomToolCard key={part.callId} part={part} />
            ))}
          </div>
        </Group>
        <div className="grid gap-16 md:grid-cols-2 md:gap-10">
          <Group title="Questions" body="Buttons or a list, free text, and links, straight from the request.">
            <LoomInteractionCard interaction={QUESTION} />
          </Group>
          <Group title="Sign-in" body="Device codes and links for the connections a tool needs.">
            <LoomInteractionCard interaction={SIGN_IN} />
          </Group>
        </div>
        <Group title="Status" body="What the agent is doing now, what was answered, and what went wrong.">
          <div className="flex flex-col gap-4">
            <LoomActivityLine status="busy" activity={{ kind: "calling", names: ["search_docs", "get_invoice"] }} />
            <LoomInteractionCard interaction={SETTLED} />
            <LoomErrorNotice error={new Error("The model provider is rate limiting requests.")} onRetry={() => undefined} retryLabel="Try again" />
          </div>
        </Group>
      </div>
    </LoomProvider>
  );
}

function Group({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h3 className="text-sm font-medium">{title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted">{body}</p>
      </div>
      {children}
    </div>
  );
}
