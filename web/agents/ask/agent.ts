import { createAnthropic } from "@ai-sdk/anthropic";
import { defineAgent } from "useloom";

const anthropic = createAnthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export default defineAgent({
  model: anthropic("claude-haiku-5-5"),
  maxSteps: 5,
});
