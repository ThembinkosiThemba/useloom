import type { LoomAgentOption, LoomCommand, LoomInteraction, LoomMention, LoomMessage, LoomSessionSummary, LoomToolPart } from "@/lib/loom/types";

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

export const COMMANDS: readonly LoomCommand[] = [
  { name: "summarize", description: "Sum up the conversation so far" },
  { name: "refund", description: "Refund an order", arguments: [{ name: "order", hint: "<order #>", required: true }] },
  { name: "tone", description: "Change how replies sound", arguments: [{ name: "tone", required: true, options: ["friendly", "formal", "brief"] }] },
  { name: "clear", description: "Start a new conversation", run: () => undefined },
];

const PEOPLE: readonly LoomMention[] = [
  { id: "u_ama", label: "Ama Owusu", description: "Billing" },
  { id: "u_jonas", label: "Jonas Berg", description: "Shipping" },
  { id: "u_lena", label: "Lena Park", description: "Support lead" },
  { id: "u_ravi", label: "Ravi Iyer", description: "Engineering" },
];

/** Stands in for a search request to the app's own backend. */
export async function searchPeople(query: string): Promise<readonly LoomMention[]> {
  await new Promise((resolve) => setTimeout(resolve, 150));
  const q = query.toLowerCase();
  return PEOPLE.filter((p) => p.label.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q));
}

export const AGENTS: readonly LoomAgentOption[] = [
  { id: "support", name: "Support", description: "Orders, refunds and returns" },
  { id: "billing", name: "Billing", description: "Invoices and payment methods" },
  { id: "docs", name: "Docs", description: "Answers from the help center" },
];

const HOUR = 60 * 60 * 1000;

/** Relative to `now`, so every day group has something in it. */
export function sampleSessions(now: number): LoomSessionSummary[] {
  return [
    { id: "s1", title: "Refund for #4182", updatedAt: now - 0.2 * HOUR },
    { id: "s2", title: "Change my delivery address", updatedAt: now - 3 * HOUR },
    { id: "s3", title: "Rotate API keys", updatedAt: now - 26 * HOUR },
    { id: "s4", title: "Invoice INV-0091 is wrong", updatedAt: now - 4 * 24 * HOUR },
    { id: "s5", title: "Set up SSO", updatedAt: now - 20 * 24 * HOUR },
  ];
}
