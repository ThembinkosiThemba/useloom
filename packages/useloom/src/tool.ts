import type { FlexibleSchema } from "ai";

/** What a tool knows about the request it is running in. */
export interface ToolContext<User = unknown> {
  /** The value returned by the agent's `auth` hook, or `null` when the agent has no `auth`. */
  user: User | null;
  threadId: string;
  request: Request;
  abortSignal?: AbortSignal;
}

export interface Tool<Input = any, Output = unknown> {
  readonly kind: "loom.tool";
  description: string;
  input: FlexibleSchema<Input>;
  run: (input: Input, ctx: ToolContext) => Output | Promise<Output>;
}

export function tool<Input, Output>(
  definition: Omit<Tool<Input, Output>, "kind">,
): Tool<Input, Output> {
  return { kind: "loom.tool", ...definition };
}
