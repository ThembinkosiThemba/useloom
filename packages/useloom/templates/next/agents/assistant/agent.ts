import { anthropic } from "@ai-sdk/anthropic";
import { defineAgent, memoryStore } from "useloom";

export default defineAgent({
  model: anthropic("claude-sonnet-5-5"),
  store: memoryStore(),
});
