import { tool as aiTool, type Tool, type ToolExecutionOptions } from "ai";
import type { Caller } from "./agent";

/** What a tool knows about the request it runs in. Tools receive it as `context`. */
export type ToolContext<User = Caller> = {
  /**
   * The caller from the agent's `auth` hook, typed by your registered user (see `Register`).
   * `null` only when no user type is registered and the agent has no `auth`.
   */
  user: User;
  threadId: string;
  request: Request;
};

/**
 * Whether a call must be approved by the user before it runs: `true` always asks,
 * a function decides per call from the input (return `true` to ask).
 */
export type Approval<Input = any> =
  | boolean
  | ((input: Input, ctx: ToolContext) => boolean | Promise<boolean>);

/**
 * The AI SDK's `tool()`, with `context` typed as Loom's {@link ToolContext}. It returns a plain
 * AI SDK tool, so tools from `ai`, providers and MCP servers work alongside it.
 *
 *   tool({
 *     description: "Look up an order",
 *     inputSchema: z.object({ id: z.string() }),
 *     execute: async ({ id }, { context }) => orders.find(id, context.user),
 *   })
 */
export function tool<Input, Output>(
  definition: Tool<Input, Output, ToolContext> & {
    execute: (
      input: Input,
      options: ToolExecutionOptions<ToolContext>,
    ) => AsyncIterable<Output> | PromiseLike<Output> | Output;
  },
): Tool<Input, Output, ToolContext> {
  return aiTool(definition);
}
