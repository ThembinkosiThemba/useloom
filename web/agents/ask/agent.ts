import { createAnthropic } from "@ai-sdk/anthropic";
import { defineAgent } from "useloom";
import { docsPages } from "./docs";

const anthropic = createAnthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export default defineAgent({
  model: anthropic("claude-haiku-5-5"),
  maxSteps: 5,
  // The user approves before the agent drafts an issue link.
  approval: { draftIssue: true },
  // Screenshots and snippets help with questions; nothing else is needed here.
  attachments: { accept: ["image/*", "text/*"], maxBytes: 5 * 1024 * 1024 },

  // "@" suggests docs pages; the model is told to read the ones the user points at.
  mentions: {
    search: async (query) => {
      const q = query.toLowerCase();
      return (await docsPages())
        .filter((p) => `${p.title} ${p.summary}`.toLowerCase().includes(q))
        .map((p) => ({ id: p.slug, label: p.title, description: p.summary, type: "docs" }));
    },
    resolve: (mention) => `The user means the docs page "${mention.label}". Read it with readDoc("${mention.id}").`,
  },

  // "/" commands: each one is the prompt the model gets.
  commands: {
    quickstart: {
      description: "Walk me through getting started",
      prompt: "Walk the user through getting started with Loom step by step, from install to a working agent on screen.",
    },
    example: {
      description: "A complete example for a use case",
      prompt: (args) =>
        `Show one complete, minimal Loom example${args ? ` for: ${args}` : ""}: the agent folder, a tool, and the UI. Use the docs.`,
    },
    explain: {
      description: "Explain a Loom concept",
      prompt: (args) => (args ? `Explain "${args}" in Loom, briefly, with a short code example.` : "Ask which Loom concept to explain."),
    },
  },
});
