import type { ToolSet } from "ai";
import type { Approval, CallerContext } from "./tool";

/** A named bundle of tools that gives an agent access to an external system. */
export interface Connector {
  readonly kind: "loom.connector";
  name: string;
  tools: ToolSet;
  /** Default approval rules for this connector's tools. The agent's `approval` setting overrides them. */
  approval?: Record<string, Approval>;
  /**
   * What the model should know about this connector for this request (e.g. a database schema),
   * added to the agent's instructions. Throwing fails the request before the model runs.
   */
  instructions?: (ctx: CallerContext) => string | undefined | Promise<string | undefined>;
}

export interface ConnectorOptions {
  approval?: Record<string, Approval>;
  instructions?: Connector["instructions"];
}

export function connector(
  name: string,
  tools: ToolSet,
  options: ConnectorOptions = {},
): Connector {
  const unknown = Object.keys(options.approval ?? {}).filter((t) => !Object.hasOwn(tools, t));
  if (unknown.length > 0) {
    throw new Error(`Loom: the ${name} connector sets approval for tools it does not have: ${unknown.join(", ")}.`);
  }
  return {
    kind: "loom.connector",
    name,
    tools,
    ...(options.approval && { approval: options.approval }),
    ...(options.instructions && { instructions: options.instructions }),
  };
}
