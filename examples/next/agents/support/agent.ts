import { anthropic } from "@ai-sdk/anthropic";
import { defineAgent } from "useloom";
import { sqliteStore } from "useloom/sqlite";

export default defineAgent({
  model: anthropic("claude-sonnet-5-5"),
  store: sqliteStore(),
  // The user approves each refund before it runs.
  approval: { refund: true },
});
