import type { InferUITools, Tool, ToolSet, UIMessage } from "ai";
import type { Agent, LoomMessageMetadata, LoomUIMessage } from "./agent";
import type { LoomDataParts } from "./composer";

/**
 * Every agent's tools, by agent name. The registry that `loom gen` writes fills this in, so
 * `useAgent("support")` checks the name and types the agent's tool calls. Empty until then.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface LoomAgents {}

/** An agent's name: one from the registry, or any string before it is generated. */
export type AgentName = [keyof LoomAgents] extends [never] ? string : Extract<keyof LoomAgents, string>;

/** The tools an agent defines in `agent.ts`. Used by the generated registry. */
export type AgentTools<A> = A extends Agent<infer T> ? T : {};

/**
 * The tools a `tools/` file exports: each named export that is a tool, and its default export
 * under `Default`, the name its path gives it. Used by the generated registry.
 */
export type ModuleTools<M, Default extends string> = {
  [K in keyof M as K extends "default" ? never : M[K] extends Tool<any, any, any> ? K : never]: M[K];
} & (M extends { default: infer T } ? { [P in Default]: T } : {});

/** A message in a chat with the named agent, with its tool calls typed when the registry knows them. */
export type AgentUIMessage<Name extends string = string> = Name extends keyof LoomAgents
  ? LoomAgents[Name] extends ToolSet
    ? UIMessage<LoomMessageMetadata, LoomDataParts, InferUITools<LoomAgents[Name]>>
    : LoomUIMessage
  : LoomUIMessage;
