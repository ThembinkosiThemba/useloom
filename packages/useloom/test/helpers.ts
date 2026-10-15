import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";

const usage = {
  inputTokens: { total: 1, noCache: 1, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 1, text: 1, reasoning: undefined },
};

function stream(chunks: unknown[]) {
  return { stream: simulateReadableStream({ chunks: chunks as never[] }) };
}

export const textReply = (text: string) =>
  stream([
    { type: "text-start", id: "t" },
    { type: "text-delta", id: "t", delta: text },
    { type: "text-end", id: "t" },
    { type: "finish", finishReason: { unified: "stop", raw: undefined }, usage },
  ]);

export const toolCall = (toolName: string, input: unknown) =>
  stream([
    { type: "tool-call", toolCallId: "call-1", toolName, input: JSON.stringify(input) },
    { type: "finish", finishReason: { unified: "tool-calls", raw: undefined }, usage },
  ]);

/** A mock model that optionally calls one tool, then replies with `text`. Repeats per request. */
export function replyWith(text: string, call?: { tool: string; input: unknown }) {
  let step = 0;
  return new MockLanguageModelV4({
    doStream: async () => {
      const callTool = call && step++ % 2 === 0;
      return callTool ? toolCall(call.tool, call.input) : textReply(text);
    },
  });
}
