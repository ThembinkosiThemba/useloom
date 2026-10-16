import { readUIMessageStream, simulateReadableStream, type UIMessageChunk } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import type { LoomUIMessage } from "../src/index";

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

/**
 * Reads a streamed reply into the final assistant message, as the browser would. A reply after an
 * approval continues the existing assistant message, so pass that message in.
 */
export async function reply(res: Response, continuing?: LoomUIMessage): Promise<LoomUIMessage> {
  const chunks = (await res.text())
    .split("\n")
    .filter((line) => line.startsWith("data: {"))
    .map((line) => JSON.parse(line.slice(6)) as UIMessageChunk);
  const stream = new ReadableStream<UIMessageChunk>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
  let last: LoomUIMessage | undefined;
  for await (const message of readUIMessageStream<LoomUIMessage>({ stream, message: continuing })) last = message;
  return last!;
}

/** Answers every pending approval, exactly as useChat's addToolApprovalResponse does. */
export function answer(message: LoomUIMessage, approved: boolean): LoomUIMessage {
  return {
    ...message,
    parts: message.parts.map((part: any) =>
      part.state === "approval-requested"
        ? { ...part, state: "approval-responded", approval: { ...part.approval, approved } }
        : part,
    ),
  };
}
