import type { FlexibleSchema } from "ai";

/** What a tool knows about the request it is running in. */
export interface ToolContext<User = unknown> {
  /** The value returned by the agent's `auth` hook, or `null` when the agent has no `auth`. */
  user: User | null;
  threadId: string;
  request: Request;
  abortSignal?: AbortSignal;
}

/**
 * Whether a call must be approved by the user before it runs: `true` always asks,
 * a function decides per call from the input (return `true` to ask).
 */
export type Approval<Input = any> =
  | boolean
  | ((input: Input, ctx: Omit<ToolContext, "abortSignal">) => boolean | Promise<boolean>);

export interface Tool<Input = any, Output = unknown> {
  readonly kind: "loom.tool";
  description: string;
  input: FlexibleSchema<Input>;
  run: (input: Input, ctx: ToolContext) => Output | Promise<Output>;
  /** Ask the user before running. Off by default; an agent's `approval` setting overrides it. */
  approval?: Approval<Input>;
}

export function tool<Input, Output>(
  definition: Omit<Tool<Input, Output>, "kind">,
): Tool<Input, Output> {
  return { kind: "loom.tool", ...definition };
}
