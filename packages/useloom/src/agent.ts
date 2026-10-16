import {
  ToolLoopAgent,
  createAgentUIStreamResponse,
  generateId,
  isStepCount,
  isToolUIPart,
  validateUIMessages,
  type LanguageModel,
  type LanguageModelUsage,
  type ToolApprovalConfiguration,
  type ToolSet,
  type UIMessage,
} from "ai";
import type { Connector } from "./connector";
import type { Store } from "./store";
import type { Approval, ToolContext } from "./tool";

/** Any AI SDK language model instance. Strings are rejected: Loom never routes them implicitly. */
export type AgentModel = Exclude<LanguageModel, string>;

export interface AgentUser {
  id: string;
}

/** Sent with every assistant message, and saved with it when the agent has a store. */
export interface LoomMessageMetadata {
  /** When the reply started, in milliseconds since the epoch. */
  createdAt?: number;
  /** `provider:modelId` of the model that replied. */
  model?: string;
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
    totalTokens?: number;
    reasoningTokens?: number;
    cachedInputTokens?: number;
  };
  finishReason?: string;
  durationMs?: number;
}

export type LoomUIMessage = UIMessage<LoomMessageMetadata>;

export interface AgentConfig<User extends AgentUser = AgentUser> {
  model: AgentModel;
  instructions?: string;
  /** AI SDK tools: from Loom's `tool()`, `ai`'s `tool()`, a provider, or an MCP client. */
  tools?: ToolSet;
  /** Bundles of tools for external systems, e.g. supabaseTools() from "useloom/supabase". */
  connectors?: Connector[];
  store?: Store;
  /** Return the signed-in user, or null to reject the request with 401. */
  auth?: (request: Request) => User | null | undefined | Promise<User | null | undefined>;
  /** Maximum model steps per request. The AI SDK default (20) applies when omitted. */
  maxSteps?: number;
  /**
   * Which tools need the user's approval before they run, by tool name. Covers tools from
   * `tools/`, `agent.ts`, and connectors, and overrides a connector's own defaults.
   */
  approval?: Record<string, Approval>;
  /**
   * Signs approval requests so a client cannot forge an approval. Defaults to the
   * LOOM_APPROVAL_SECRET environment variable. Required in production when any tool needs approval.
   */
  approvalSecret?: string;
}

export interface Agent {
  readonly config: AgentConfig<any>;
  /**
   * Web-standard handler. POST `{ id, message }` to chat (with a store, the server keeps the
   * history), or `{ id, messages }` without one. GET `?threadId=` loads a stored thread.
   */
  fetch(request: Request): Promise<Response>;
}

export function defineAgent<User extends AgentUser>(config: AgentConfig<User>): Agent {
  if (typeof (config.model as unknown) === "string") {
    throw new TypeError(
      `Loom: "model" must be a model instance, e.g. anthropic("${String(config.model)}"). ` +
        "Model strings are not resolved implicitly.",
    );
  }

  const allTools = collectTools(config);
  const model = modelName(config.model);
  // Built on the first chat request: an agent from agent.ts is only complete once its folder's tools are merged in.
  let runner: ToolLoopAgent<ToolContext<User>, ToolSet> | undefined;

  return {
    config,
    async fetch(request) {
      let user: User | null = null;
      if (config.auth) {
        user = (await config.auth(request)) ?? null;
        if (!user) return error(401, "Unauthorized");
      }

      if (request.method === "GET") {
        const threadId = new URL(request.url).searchParams.get("threadId");
        if (!config.store) return error(404, "This agent has no store");
        if (!threadId) return error(400, "Missing threadId");
        const messages = (await config.store.load(storeKey(user, threadId))) ?? [];
        return Response.json({ messages });
      }

      if (request.method !== "POST") {
        return error(405, "Method not allowed", { Allow: "GET, POST" });
      }

      if (!runner) {
        const built = createRunner<User>(config, allTools);
        if (built instanceof Error) {
          console.error(built.message);
          return error(500, built.message);
        }
        runner = built;
      }

      const body = (await request.json().catch(() => null)) as {
        id?: unknown;
        message?: unknown;
        messages?: unknown;
      } | null;
      if (!body || typeof body.id !== "string") {
        return error(400, "Expected a JSON body of { id, message } or { id, messages }");
      }
      const threadId = body.id;
      const store = config.store;

      let uiMessages: LoomUIMessage[];
      if (store) {
        // The stored thread is the record. Only the newest message comes from the client: a user
        // message, or the user's answers to approvals that are pending in the stored thread.
        const incoming = body.message ?? (Array.isArray(body.messages) ? body.messages.at(-1) : undefined);
        let message: LoomUIMessage;
        try {
          [message] = await validateUIMessages<LoomUIMessage>({ messages: [incoming], tools: allTools });
        } catch {
          return error(400, "Invalid message");
        }
        const stored = ((await store.load(storeKey(user, threadId))) ?? []) as LoomUIMessage[];
        const merged = applyMessage(stored, message);
        if (typeof merged === "string") return error(400, merged);
        uiMessages = merged;
      } else {
        // Nothing is stored, so the client holds the conversation.
        if (!Array.isArray(body.messages)) return error(400, "Expected a JSON body of { id, messages }");
        try {
          uiMessages = await validateUIMessages<LoomUIMessage>({ messages: body.messages, tools: allTools });
        } catch {
          return error(400, "Invalid messages");
        }
      }

      const startedAt = Date.now();
      // After an approval the reply continues the last assistant message: carry its totals forward.
      const last = uiMessages.at(-1);
      const previous = last?.role === "assistant" ? last.metadata : undefined;
      return createAgentUIStreamResponse({
        agent: runner,
        uiMessages,
        options: { user, threadId, request },
        abortSignal: request.signal,
        originalMessages: uiMessages,
        generateMessageId: generateId,
        messageMetadata: ({ part }): LoomMessageMetadata | undefined => {
          if (part.type === "start") return { createdAt: previous?.createdAt ?? startedAt, model };
          if (part.type === "finish") {
            return {
              usage: addUsage(previous?.usage, compactUsage(part.totalUsage)),
              finishReason: part.finishReason,
              durationMs: (previous?.durationMs ?? 0) + Date.now() - startedAt,
            };
          }
          return undefined;
        },
        onEnd: store
          ? ({ messages }) => store.save(storeKey(user, threadId), messages)
          : undefined,
      });
    },
  };
}

export interface AgentFolder {
  name: string;
  instructions?: string;
  tools?: Record<string, unknown>;
}

/**
 * Merges an agent folder's `instructions.md` and `tools/` into the agent from its `agent.ts`.
 * Called by the registry that `loom gen` writes; you rarely call it yourself.
 */
export function fromFolder(agent: Agent, folder: AgentFolder): Agent {
  const where = `agents/${folder.name}`;
  if (!agent || typeof agent.fetch !== "function" || !agent.config) {
    throw new TypeError(`Loom: ${where}/agent.ts must default-export defineAgent({ ... })`);
  }
  const { config } = agent;

  if (config.instructions !== undefined && folder.instructions !== undefined) {
    throw new Error(
      `Loom: ${where} sets instructions in both agent.ts and instructions.md. Keep one.`,
    );
  }

  const tools: ToolSet = {};
  for (const [name, value] of Object.entries(folder.tools ?? {})) {
    if (!isTool(value)) {
      throw new TypeError(`Loom: ${where}/tools/${name} must default-export tool({ ... })`);
    }
    if (config.tools && Object.hasOwn(config.tools, name)) {
      throw new Error(`Loom: ${where} defines the tool "${name}" in both agent.ts and tools/.`);
    }
    tools[name] = value;
  }

  return defineAgent({
    ...config,
    instructions: config.instructions ?? folder.instructions,
    tools: { ...tools, ...config.tools },
  });
}

/**
 * Adds the client's newest message to the stored thread. A new user message is appended; a known
 * one (edited or regenerated) replaces the stored copy and drops what followed it. An assistant
 * message only answers approvals: the stored message is kept, and only `approved` and `reason`
 * are taken for calls that are still waiting. Returns a reason string when the message is refused.
 */
function applyMessage(stored: LoomUIMessage[], message: LoomUIMessage): LoomUIMessage[] | string {
  if (message.role === "user") {
    const at = stored.findIndex((m) => m.id === message.id);
    if (at === -1) return [...stored, message];
    if (stored[at].role !== "user") return "That message id belongs to another message";
    return [...stored.slice(0, at), message];
  }

  if (message.role !== "assistant") return "Expected a user message or approval answers";
  const last = stored.at(-1);
  if (!last || last.role !== "assistant" || last.id !== message.id) {
    return "Only the last assistant message can be continued";
  }

  const answers = new Map<string, { approved: boolean; reason?: string }>();
  for (const part of message.parts) {
    if (isToolUIPart(part) && part.state === "approval-responded") {
      const { id, approved, reason } = part.approval;
      answers.set(id, { approved: approved === true, ...(typeof reason === "string" && { reason }) });
    }
  }
  let answered = 0;
  const parts = last.parts.map((part) => {
    if (!isToolUIPart(part) || part.state !== "approval-requested") return part;
    const answer = answers.get(part.approval.id);
    if (!answer) return part;
    answered++;
    return { ...part, state: "approval-responded", approval: { ...part.approval, ...answer } } as unknown as typeof part;
  });
  if (answered === 0) return "No pending approval was answered";
  return [...stored.slice(0, -1), { ...last, parts }];
}

/** An AI SDK tool: a function tool has an input schema, a provider tool is typed "provider". */
function isTool(value: unknown): value is ToolSet[string] {
  if (typeof value !== "object" || value === null) return false;
  return "inputSchema" in value || (value as { type?: unknown }).type === "provider";
}

function collectTools(config: AgentConfig<any>): ToolSet {
  const tools: ToolSet = { ...config.tools };
  for (const c of config.connectors ?? []) {
    for (const [name, t] of Object.entries(c.tools)) {
      if (Object.hasOwn(tools, name)) {
        throw new Error(`Loom: the ${c.name} connector's tool "${name}" clashes with another tool.`);
      }
      tools[name] = t;
    }
  }
  return tools;
}

/**
 * The AI SDK agent behind a Loom agent. Built once; the caller reaches it per request as call
 * `options`, which `prepareCall` hands to every tool as its context.
 */
function createRunner<User>(
  config: AgentConfig<any>,
  tools: ToolSet,
): ToolLoopAgent<ToolContext<User>, ToolSet> | Error {
  let rules: Record<string, Approval>;
  try {
    rules = approvalRules(config, tools);
  } catch (e) {
    return e as Error;
  }
  const secret = Object.keys(rules).length > 0 ? approvalSecret(config) : undefined;
  if (secret instanceof Error) return secret;

  const names = Object.keys(tools);
  return new ToolLoopAgent<ToolContext<User>, ToolSet>({
    model: config.model,
    instructions: config.instructions,
    tools,
    ...(config.maxSteps !== undefined && { stopWhen: isStepCount(config.maxSteps) }),
    ...(secret && {
      toolApproval: toolApproval(rules),
      experimental_toolApprovalSecret: secret,
    }),
    prepareCall: ({ options, ...call }) => ({
      ...call,
      toolsContext: Object.fromEntries(names.map((name) => [name, options])),
    }),
  });
}

/** The effective approval rule per tool: the agent's `approval` setting wins over a connector's default. */
function approvalRules(config: AgentConfig<any>, tools: ToolSet) {
  const unknown = Object.keys(config.approval ?? {}).filter((name) => !Object.hasOwn(tools, name));
  if (unknown.length > 0) {
    throw new Error(
      `Loom: approval lists tools this agent does not have: ${unknown.join(", ")}. ` +
        `Tools: ${Object.keys(tools).join(", ") || "none"}.`,
    );
  }
  const rules: Record<string, Approval> = {};
  for (const c of config.connectors ?? []) Object.assign(rules, c.approval);
  Object.assign(rules, config.approval);
  for (const [name, rule] of Object.entries(rules)) if (!rule) delete rules[name];
  return rules;
}

function toolApproval(rules: Record<string, Approval>): ToolApprovalConfiguration<ToolSet, any> {
  return Object.fromEntries(
    Object.entries(rules).map(([name, rule]) => [
      name,
      rule === true
        ? "user-approval"
        : async (input: unknown, { toolContext }: { toolContext: ToolContext<any> }) =>
            (await (rule as Exclude<Approval, boolean>)(input, toolContext)) ? "user-approval" : undefined,
    ]),
  ) as ToolApprovalConfiguration<ToolSet, any>;
}

let devSecret: string | undefined;
let warnedDevSecret = false;

function approvalSecret(config: AgentConfig<any>): string | Error {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
  const secret = config.approvalSecret ?? env.LOOM_APPROVAL_SECRET;
  if (secret) return secret;
  if (env.NODE_ENV === "production") {
    return new Error(
      "Loom: a tool needs approval, so set LOOM_APPROVAL_SECRET (32+ random bytes, e.g. `openssl rand -base64 32`). " +
        "It signs approvals so they cannot be forged.",
    );
  }
  if (!warnedDevSecret) {
    warnedDevSecret = true;
    console.warn("loom: using a temporary approval secret for development. Set LOOM_APPROVAL_SECRET before deploying.");
  }
  devSecret ??= Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
  return devSecret;
}

function modelName(model: AgentModel) {
  const m = model as { provider?: string; modelId?: string };
  return m.modelId ? (m.provider ? `${m.provider}:${m.modelId}` : m.modelId) : undefined;
}

function compactUsage(usage: LanguageModelUsage): LoomMessageMetadata["usage"] {
  const all = {
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    totalTokens: usage.totalTokens,
    reasoningTokens: usage.outputTokenDetails?.reasoningTokens,
    cachedInputTokens: usage.inputTokenDetails?.cacheReadTokens,
  };
  return Object.fromEntries(Object.entries(all).filter(([, v]) => v !== undefined));
}

function addUsage(a: LoomMessageMetadata["usage"], b: LoomMessageMetadata["usage"]) {
  if (!a) return b;
  const sum: Record<string, number> = { ...a } as Record<string, number>;
  for (const [key, value] of Object.entries(b ?? {})) {
    if (typeof value === "number") sum[key] = (sum[key] ?? 0) + value;
  }
  return sum as LoomMessageMetadata["usage"];
}

function storeKey(user: AgentUser | null, threadId: string) {
  return user ? `${user.id}/${threadId}` : threadId;
}

function error(status: number, message: string, headers?: HeadersInit) {
  return Response.json({ error: message }, { status, headers });
}
