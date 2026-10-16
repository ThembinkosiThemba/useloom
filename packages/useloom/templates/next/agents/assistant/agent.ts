import { anthropic } from "@ai-sdk/anthropic";
import { defineAgent } from "useloom";
import { sqliteStore } from "useloom/sqlite";

export default defineAgent({
  model: anthropic("claude-sonnet-5-5"),
  store: sqliteStore(), // threads saved to .loom/loom.db
  // Type "/" in the chat to run one. Add your own; `mentions` adds "@" suggestions the same way.
  commands: {
    help: { description: "What can you do?", prompt: "Briefly list what you can help with and the tools you have." },
  },
});
