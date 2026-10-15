import { google } from "@ai-sdk/google";
import { defineAgent } from "useloom";

export default defineAgent({
  model: google("gemini-3.8-flash"),
});
