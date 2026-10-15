import {
  ToolLoopAgent,
  createAgentUIStreamResponse,
  generateId,
  isStepCount,
  tool as aiTool,
  validateUIMessages,
  type LanguageModel,
  type ToolSet,
  type UIMessage,
} from "ai";
import type { Connector } from "./connector";
import type { Store } from "./store";
import type { Tool, ToolContext } from "./tool";

/** Any AI SDK language model instance. Strings are rejected: Loom never routes them implicitly. */
export type AgentModel = Exclude<LanguageModel, string>;

export interface AgentUser {
  id: string;
}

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

      const body = (await request.json().catch(() => null)) as {
        id?: unknown;
        messages?: unknown;
      } | null;
      if (!body || typeof body.id !== "string" || !Array.isArray(body.messages)) {
        return error(400, "Expected a JSON body of { id, messages }");
      }
      const threadId = body.id;

      const tools = bindTools(allTools, { user, threadId, request });

      let uiMessages: UIMessage[];
      try {
        uiMessages = await validateUIMessages({ messages: body.messages, tools });
      } catch {
        return error(400, "Invalid messages");
      }

      const agent = new ToolLoopAgent({
        model: config.model,
        instructions: config.instructions,
        tools,
        ...(config.maxSteps !== undefined && { stopWhen: isStepCount(config.maxSteps) }),
      });

      const store = config.store;
      return createAgentUIStreamResponse({
        agent,
        uiMessages,
        abortSignal: request.signal,
        originalMessages: uiMessages,
        generateMessageId: generateId,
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

function storeKey(user: AgentUser | null, threadId: string) {
  return user ? `${user.id}/${threadId}` : threadId;
}

function error(status: number, message: string, headers?: HeadersInit) {
  return Response.json({ error: message }, { status, headers });
}
