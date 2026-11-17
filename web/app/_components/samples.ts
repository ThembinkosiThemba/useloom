import type { LoomInteraction, LoomMessage, LoomToolPart } from "@/lib/loom/types";

// Sample data for the site's previews: the shapes eve streams, rendered by the real components.

export const TOOL_CALLS: readonly LoomToolPart[] = [
  { type: "tool", callId: "t1", kind: "tool", name: "search_docs", label: "Search docs", state: "streaming", inputText: '{ "query": "rotate api keys' },
  {
    type: "tool",
    callId: "t2",
    kind: "tool",
    name: "get_invoice",
    label: "Get invoice INV-0091",
    state: "completed",
    input: { id: "INV-0091" },
    output: { amount: "$1,240.00", due: "2026-12-01", status: "open" },
  },
  {
    type: "tool",
    callId: "t3",
    kind: "tool",
    name: "sync_crm",
    label: "Sync contacts",
    state: "failed",
    input: { since: "2026-11-01" },
    error: { code: "UNAUTHORIZED", message: "The CRM token has expired.", hint: "Reconnect the CRM in Settings → Integrations." },
  },
];

export const APPROVAL_CALL: LoomToolPart = {
  type: "tool",
  callId: "t4",
  kind: "tool",
  name: "delete_invoices",
  label: "Delete 3 draft invoices",
  state: "approval",
  input: { ids: ["INV-0102", "INV-0103", "INV-0107"] },
  interaction: {
    interactionId: "approve-delete",
    status: "open",
    request: {
      kind: "approval",
      prompt: "Delete the 3 draft invoices? This can't be undone.",
      options: [
        { id: "approve", label: "Delete", style: "danger" },
        { id: "deny", label: "Keep them" },
      ],
    },
  },
};

export const QUESTION: LoomInteraction = {
  interactionId: "q1",
  status: "open",
  request: {
    kind: "question",
    prompt: "Which plan should I move the team to?",
    display: "select",
    options: [
      { id: "team", label: "Team", description: "$12 a seat" },
      { id: "business", label: "Business", description: "$24 a seat, SSO" },
      { id: "enterprise", label: "Enterprise", description: "Custom" },
    ],
    initialOptionId: "business",
  },
};

export const SIGN_IN: LoomInteraction = {
  interactionId: "s1",
  status: "open",
  request: {
    kind: "sign-in",
    prompt: "Connect GitHub so I can open the pull request.",
    signIn: { name: "github", displayName: "GitHub", userCode: "WDJB-MJHT", url: "https://github.com/login/device" },
  },
};

export const SETTLED: LoomInteraction = {
  interactionId: "a1",
  status: "settled",
  outcome: "accepted",
  answer: { optionId: "approve" },
  request: {
    kind: "approval",
    prompt: "Archive the Q3 workspace?",
    options: [
      { id: "approve", label: "Archive" },
      { id: "deny", label: "Keep it" },
    ],
  },
};

export const CONVERSATION: readonly LoomMessage[] = [
  { id: "m1", role: "user", parts: [{ type: "text", text: "What's still open on the Acme account?" }], metadata: { status: "complete" } },
  {
    id: "m2",
    role: "assistant",
    metadata: { status: "complete" },
    parts: [
      { type: "reasoning", text: "Check invoices for Acme, then summarize anything unpaid.", state: "done" },
      TOOL_CALLS[1],
      { type: "text", text: "One invoice is open: **INV-0091** for **$1,240.00**, due December 1. Want me to send a reminder?", state: "done" },
    ],
  },
];
