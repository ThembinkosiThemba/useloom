import { anthropic } from "@ai-sdk/anthropic";
import { defineAgent } from "useloom";

export default defineAgent({
  model: anthropic("claude-haiku-5-5"),
  maxSteps: 5,
});
