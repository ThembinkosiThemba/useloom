import { anthropic } from "@ai-sdk/anthropic";
import { defineAgent } from "useloom";
import { sqliteStore } from "useloom/sqlite";

export default defineAgent({
  model: anthropic("claude-sonnet-5-5"),
  store: sqliteStore(), // threads saved to .loom/loom.db
});
