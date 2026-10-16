import type { ToolSet } from "ai";
import type { Approval } from "./tool";

/** A named bundle of tools that gives an agent access to an external system. */
export interface Connector {
  readonly kind: "loom.connector";
  name: string;
  tools: ToolSet;
  /** Default approval rules for this connector's tools. The agent's `approval` setting overrides them. */
  approval?: Record<string, Approval>;
}

export function connector(
  name: string,
  tools: ToolSet,
  options: { approval?: Record<string, Approval> } = {},
): Connector {
  const unknown = Object.keys(options.approval ?? {}).filter((t) => !Object.hasOwn(tools, t));
  if (unknown.length > 0) {
    throw new Error(`Loom: the ${name} connector sets approval for tools it does not have: ${unknown.join(", ")}.`);
  }
  return { kind: "loom.connector", name, tools, ...(options.approval && { approval: options.approval }) };
}
