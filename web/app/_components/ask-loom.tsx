"use client";

import { AgentPanel } from "useloom/ui";

/** Prompts on an empty Ask Loom chat. "/" ones run the agent's commands. */
export const ASK_SUGGESTIONS = [
  "How do I require approval for a tool?",
  "/quickstart",
  "/example a support agent with Supabase",
  "How do I pass my app's user to tools?",
];

export const ASK_LABELS = {
  title: "Ask Loom",
  placeholder: "Ask about Loom, / for commands, @ for docs",
  empty: "Answers from the Loom docs, with code.",
};

/**
 * The site's agent: docked on the right and pushing the page aside, opened from the header,
 * the page, or ⌘K / Ctrl+K.
 */
export function AskLoomPanel() {
  return (
    <AgentPanel
      agent="ask"
      title="Ask Loom"
      labels={ASK_LABELS}
      suggestions={ASK_SUGGESTIONS}
      launcher={false}
      mode="push"
      width={420}
    />
  );
}
