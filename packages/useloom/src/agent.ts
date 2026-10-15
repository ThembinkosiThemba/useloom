import {
  ToolLoopAgent,
  createAgentUIStreamResponse,
  generateId,
  isStepCount,
  tool as aiTool,
  validateUIMessages,
  type LanguageModel,
  type LanguageModelUsage,
  type ToolApprovalConfiguration,
  type ToolSet,
  type UIMessage,
} from "ai";
import type { Connector } from "./connector";
import type { Store } from "./store";
import type { Approval, Tool, ToolContext } from "./tool";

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
  tools?: Record<string, Tool>;
  /** Bundles of tools for external systems, e.g. supabaseTools() from "useloom/supabase". */
  connectors?: Connector[];
  store?: Store;
  /** Return the signed-in user, or null to reject the request with 401. */
  auth?: (request: Request) => User | null | undefined | Promise<User | null | undefined>;
  /** Maximum model steps per request. The AI SDK default (20) applies when omitted. */
  maxSteps?: number;
  /**
   * Which tools need the user's approval before they run, by tool name. Covers tools from
   * `tools/`, `agent.ts`, and connectors, and overrides each tool's own `approval` setting.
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
  /** Web-standard handler. POST `{ id, messages }` to chat; GET `?threadId=` to load a stored thread. */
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
  let rules: Record<string, Approval> | undefined;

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

      try {
        // Checked on first use: an agent from agent.ts is only complete once its folder's tools are merged in.
        rules ??= approvalRules(config, allTools);
      } catch (e) {
        console.error((e as Error).message);
        return error(500, (e as Error).message);
      }
      const secret = Object.keys(rules).length > 0 ? approvalSecret(config) : undefined;
      if (secret instanceof Error) {
        console.error(secret.message);
        return error(500, secret.message);
      }

      const body = (await request.json().catch(() => null)) as {
        id?: unknown;
        messages?: unknown;
      } | null;
      if (!body || typeof body.id !== "string" || !Array.isArray(body.messages)) {
        return error(400, "Expected a JSON body of { id, messages }");
      }
      const threadId = body.id;
      const ctx = { user, threadId, request };

      const tools = bindTools(allTools, ctx);

      let uiMessages: LoomUIMessage[];
      try {
        uiMessages = await validateUIMessages<LoomUIMessage>({ messages: body.messages, tools });
      } catch {
        return error(400, "Invalid messages");
      }

      const agent = new ToolLoopAgent({
        model: config.model,
        instructions: config.instructions,
        tools,
        ...(config.maxSteps !== undefined && { stopWhen: isStepCount(config.maxSteps) }),
        ...(secret && {
          toolApproval: toolApproval(rules, ctx),
          experimental_toolApprovalSecret: secret,
        }),
      });

      const startedAt = Date.now();
      // After an approval the reply continues the last assistant message: carry its totals forward.
      const last = uiMessages.at(-1);
      const previous = last?.role === "assistant" ? last.metadata : undefined;
      const store = config.store;
      return createAgentUIStreamResponse({
        agent,
        uiMessages,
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

  const tools: Record<string, Tool> = {};
  for (const [name, value] of Object.entries(folder.tools ?? {})) {
    if ((value as Tool | undefined)?.kind !== "loom.tool") {
      throw new TypeError(`Loom: ${where}/tools/${name} must default-export tool({ ... })`);
    }
    if (config.tools && Object.hasOwn(config.tools, name)) {
      throw new Error(`Loom: ${where} defines the tool "${name}" in both agent.ts and tools/.`);
    }
    tools[name] = value as Tool;
  }

  return defineAgent({
    ...config,
    instructions: config.instructions ?? folder.instructions,
    tools: { ...tools, ...config.tools },
  });
}

function collectTools(config: AgentConfig<any>): Record<string, Tool> {
  const tools: Record<string, Tool> = { ...config.tools };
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

/** The effective approval rule per tool: the agent's `approval` setting wins over the tool's own. */
function approvalRules(config: AgentConfig<any>, tools: Record<string, Tool>) {
  const unknown = Object.keys(config.approval ?? {}).filter((name) => !Object.hasOwn(tools, name));
  if (unknown.length > 0) {
    throw new Error(
      `Loom: approval lists tools this agent does not have: ${unknown.join(", ")}. ` +
        `Tools: ${Object.keys(tools).join(", ") || "none"}.`,
    );
  }
  const rules: Record<string, Approval> = {};
  for (const [name, t] of Object.entries(tools)) {
    const rule = config.approval && Object.hasOwn(config.approval, name) ? config.approval[name] : t.approval;
    if (rule) rules[name] = rule;
  }
  return rules;
}

function toolApproval(
  rules: Record<string, Approval>,
  ctx: Omit<ToolContext, "abortSignal">,
): ToolApprovalConfiguration<ToolSet, any> {
  return Object.fromEntries(
    Object.entries(rules).map(([name, rule]) => [
      name,
      rule === true
        ? "user-approval"
        : async (input: unknown) => ((await (rule as Exclude<Approval, boolean>)(input, ctx)) ? "user-approval" : undefined),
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

function bindTools(tools: Record<string, Tool>, ctx: Omit<ToolContext, "abortSignal">): ToolSet {
  return Object.fromEntries(
    Object.entries(tools).map(([name, t]) => [
      name,
      aiTool({
        description: t.description,
        inputSchema: t.input,
        execute: (input: unknown, { abortSignal }: { abortSignal?: AbortSignal }) =>
          t.run(input, { ...ctx, abortSignal }),
      }),
    ]),
  );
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
