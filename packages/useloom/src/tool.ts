import { tool as aiTool, type Tool, type ToolExecutionOptions } from "ai";
import type { Access, Caller, LoomState } from "./agent";

/** Who is calling and in which thread: what `auth` returned, before the agent's `state` runs. */
export type CallerContext<User = Caller> = {
  /**
   * What the agent's `auth` hook returned, typed by your registered user (see `Register`).
   * `null` only when no user type is registered and the agent has no `auth`.
   */
  user: User;
  threadId: string;
  /** The HTTP request. Absent in `agent.run()` unless the caller passes one. */
  request?: Request;
};

/** What a tool knows about the request it runs in. Tools receive it as `context`. */
export type ToolContext<User = Caller> = CallerContext<User> & {
  /** What the agent's `state` hook returned for this request (see `Register`). `{}` without one. */
  state: LoomState;
};

/**
 * Whether a call must be approved by the user before it runs: `true` always asks,
 * a function decides per call from the input (return `true` to ask).
 */
export type Approval<Input = any> =
  | boolean
  | ((input: Input, ctx: ToolContext) => boolean | Promise<boolean>);

/** Rules a tool carries with it. The agent's `approval` and `access` maps override them by name. */
export interface ToolPolicy<Input = any> {
  approval?: Approval<Input>;
  access?: Access;
}

// Kept beside the tool rather than on it: the tool stays a plain AI SDK tool.
const policies = new WeakMap<object, ToolPolicy>();

/** The `approval` and `access` a tool was defined with, if any. */
export function toolPolicy(value: unknown): ToolPolicy | undefined {
  return typeof value === "object" && value !== null ? policies.get(value) : undefined;
}

/**
 * The AI SDK's `tool()`, with `context` typed as Loom's {@link ToolContext}, and optional rules
 * that travel with the tool, typed by its input:
 *
 *   tool({
 *     description: "Refund an order",
 *     inputSchema: z.object({ orderId: z.string(), amount: z.number() }),
 *     approval: (input) => input.amount > 100, // the user approves large refunds
 *     access: (user) => user.role === "admin", // only admins get this tool
 *     execute: async ({ orderId }, { context }) => payments.refund(orderId, context.user),
 *   })
 *
 * It returns a plain AI SDK tool, so tools from `ai`, providers and MCP servers work alongside it.
 */
export function tool<Input, Output>(
  definition: Tool<Input, Output, ToolContext> & {
    execute: (
      input: Input,
      options: ToolExecutionOptions<ToolContext>,
    ) => AsyncIterable<Output> | PromiseLike<Output> | Output;
    /** Ask the user before this tool runs: always (`true`), or when the function says so. */
    approval?: Approval<NoInfer<Input>>;
    /** Which callers get this tool at all. A tool a caller may not use is never shown to the model. */
    access?: Access;
  },
): Tool<Input, Output, ToolContext> {
  const { approval, access, ...rest } = definition;
  const created = aiTool(rest as Tool<Input, Output, ToolContext>);
  if (approval !== undefined || access !== undefined) policies.set(created, { approval, access });
  return created;
}
