import type { Tool } from "./tool";

/** A named bundle of tools that gives an agent access to an external system. */
export interface Connector {
  readonly kind: "loom.connector";
  name: string;
  tools: Record<string, Tool>;
}

export function connector(name: string, tools: Record<string, Tool>): Connector {
  return { kind: "loom.connector", name, tools };
}
