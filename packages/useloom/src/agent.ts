import {
  ToolLoopAgent,
  createAgentUIStreamResponse,
  generateId,
  isStepCount,
  isToolUIPart,
  jsonSchema,
  tool as aiTool,
  validateUIMessages,
  type GenerateTextOnStepEndCallback,
  type ModelMessage,
  type LanguageModel,
  type LanguageModelUsage,
  type ToolApprovalConfiguration,
  type ToolExecutionEndEvent,
  type ToolExecutionStartEvent,
  type ToolSet,
  type TranscriptionModel,
  type UIMessage,
} from "ai";
import {
  checkComposerOptions,
  composerConfig,
  convertDataPart,
  prepareUserMessage,
  searchMentions,
  stripServerFields,
  transcribeAudio,
  type AttachmentsConfig,
  type Command,
  type LoomDataParts,
  type MentionsConfig,
} from "./composer";
import type { Connector } from "./connector";
import { LOAD_TOOLS, toolNameFromPath } from "./names";
import type { Store } from "./store";
import { toolPolicy, type Approval, type CallerContext, type ToolContext } from "./tool";

/** Any AI SDK language model instance. Strings are rejected: Loom never routes them implicitly. */
export type AgentModel = Exclude<LanguageModel, string>;

/**
 * Declare your app's types once; `auth`, `state`, `access` and every tool's `context` then use them:
 *
 *   declare module "useloom" {
 *     interface Register {
 *       // What `auth` returns: whatever your tools need to know about the caller.
 *       user: { userId: string; workspaceId: string; role: "admin" | "member" };
 *       // What `state` returns for each reply, e.g. a run id.
 *       state: { runId: string };
 *     }
 *   }
 *
 * With a registered user, every agent must have `auth`, so `context.user` is never null. With a
 * registered state, every agent must have `state`.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface Register {}

/** What `auth` returns: your registered type, or any object. Loom reads nothing from it. */
export type LoomUser = Register extends { user: infer U extends object } ? U : Record<string, unknown>;

/** The caller as tools see it. `null` only when no user type is registered and the agent has no `auth`. */
export type Caller = Register extends { user: object } ? LoomUser : LoomUser | null;

/** What `state` returns for a reply: your registered type, or any object. */
export type LoomState = Register extends { state: infer S extends object } ? S : Record<string, unknown>;

/**
 * Reads the caller from your app's own session (cookie, JWT, API key) and returns whatever your
 * tools need to know about them. Return `null` to answer 401. Throw a `Response` to answer with it
 * instead, e.g. a 403.
 */
export type AuthHook = (request: Request) => LoomUser | null | undefined | Promise<LoomUser | null | undefined>;

/** Whether this caller may use a tool. A tool it may not use is removed before the model sees it. */
export type Access = (user: Caller, ctx: CallerContext) => boolean | Promise<boolean>;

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

export type LoomUIMessage = UIMessage<LoomMessageMetadata, LoomDataParts>;

/** What the browser says about where the user is, e.g. `{ page: "/orders/42" }`. Untrusted: a hint only. */
export type ClientContext = Record<string, unknown>;

/** What `context` gets: the request's tool context, plus the browser's hints. */
export type RequestContext = ToolContext & { client: ClientContext };

/**
 * A group of tools the model loads when it needs them, so a large agent sends only a few tools
 * with each call. Until then the model sees the toolset's name and description.
 */
export interface Toolset {
  /** What the tools are for. The model reads it to decide when to load them. */
  description: string;
  /** Tool names. Defaults to the tools under the agent's `tools/<toolset name>/` folder. */
  tools?: string[];
}

/** A model, or a function that picks one for each reply, e.g. the model the user chose. */
export type ModelOption = AgentModel | ((ctx: ToolContext) => AgentModel | Promise<AgentModel>);

/** Runs once per reply, after the request is accepted. What it returns is `context.state`. */
export type StateHook = (ctx: CallerContext) => LoomState | Promise<LoomState>;

/** A finished model step: its text, tool calls and results, usage and finish reason. */
export type StepEndEvent = Parameters<GenerateTextOnStepEndCallback<ToolSet>>[0];
/** A tool call about to run. */
export type ToolStartEvent = Omit<ToolExecutionStartEvent, "toolContext">;
/** A tool call that ran: `toolOutput` holds its result or error, `toolExecutionMs` how long it took. */
export type ToolEndEvent = Omit<ToolExecutionEndEvent, "toolContext">;

/** How a reply ended. `onEnd` gets it once for every reply whose `state` ran. */
export interface EndEvent {
  /** `failed` sets `error`. `aborted`: the request was cancelled, e.g. the browser went away. */
  status: "completed" | "failed" | "aborted";
  error?: unknown;
  /** The reply. Absent when the reply failed before the model answered. */
  message?: LoomUIMessage;
  /** The whole thread, as saved when the agent has a store. */
  messages: LoomUIMessage[];
}

interface AgentOptions<TOOLS extends ToolSet = ToolSet> {
  /** A model instance, or a function that picks one per reply from the tool context. */
  model: ModelOption;
  instructions?: string;
  /**
   * What the model should know about this request, added to the instructions on every call: the
   * user's plan, their team, the page they are on (`ctx.client`, sent by the browser). Runs on the
   * server with the caller. Treat `ctx.client` as a hint; tools still check access themselves.
   */
  context?: (ctx: RequestContext) => string | undefined | Promise<string | undefined>;
  /**
   * Who owns a stored thread, from what `auth` returned, e.g. `` (u) => `${u.workspaceId}:${u.userId}` ``.
   * Threads are saved, loaded and listed under it, so callers only ever see their own owner's
   * threads. Required when the agent has both `auth` and a `store`.
   */
  owner?: (user: LoomUser) => string;
  /**
   * Your own per-reply values: a run id, a sandbox, a redactor. Runs once per reply after the
   * request is checked; what it returns is `context.state` in tools, `model`, `context` and every
   * hook. Once it returns, `onEnd` runs for that reply.
   */
  state?: StateHook;
  /** After each model step, with its tool calls, results and usage. */
  onStepEnd?: (step: StepEndEvent, ctx: ToolContext) => void | Promise<void>;
  /** Before a tool runs. */
  onToolExecutionStart?: (event: ToolStartEvent, ctx: ToolContext) => void | Promise<void>;
  /** After a tool ran, with its output or error and how long it took. */
  onToolExecutionEnd?: (event: ToolEndEvent, ctx: ToolContext) => void | Promise<void>;
  /** Once per reply whose `state` ran, after the thread is saved: completed, failed or aborted. */
  onEnd?: (event: EndEvent, ctx: ToolContext) => void | Promise<void>;
  /**
   * Called with each error during a reply. Return the message the user sees; without this hook
   * they see "An error occurred." and the error is logged.
   */
  onError?: (error: unknown, ctx: ToolContext) => string | void;
  /** AI SDK tools: from Loom's `tool()`, `ai`'s `tool()`, a provider, or an MCP client. */
  tools?: TOOLS;
  /**
   * Tools the model loads on demand, by toolset name. Their tools stay out of each call until the
   * model asks for them with the built-in `loadTools` tool, once per thread.
   */
  toolsets?: Record<string, Toolset>;
  /** Bundles of tools for external systems, e.g. supabaseTools() from "useloom/supabase". */
  connectors?: Connector[];
  store?: Store;
  /** Maximum model steps per request. The AI SDK default (20) applies when omitted. */
  maxSteps?: number;
  /**
   * Which tools need the user's approval before they run, by tool name. Covers tools from
   * `tools/`, `agent.ts`, and connectors, and overrides a connector's own defaults.
   */
  approval?: Record<string, Approval>;
  /**
   * Which callers may use which tools, by tool name. Checked on every request; a tool the caller
   * may not use is left out of the request entirely, so the model never sees or calls it.
   * Tools without a rule are open to every caller.
   */
  access?: Record<string, Access>;
  /**
   * Signs approval requests so a client cannot forge an approval. Defaults to the
   * LOOM_APPROVAL_SECRET environment variable. Required in production when any tool needs approval.
   */
  approvalSecret?: string;
  /**
   * What "@" offers in the chat: your search, run on the server with the caller, and optional
   * context the model gets for each mention. What a mention means is up to you.
   */
  mentions?: MentionsConfig;
  /**
   * "/" commands, by name. Each one's prompt is what the model gets when the user runs it; a
   * prompt function can do any server work first. `/new` (a fresh chat) is built into the UI.
   */
  commands?: Record<string, Command>;
  /**
   * An AI SDK transcription model, e.g. openai.transcription("whisper-1"). The mic then records and
   * transcribes on the server, in every browser. Without it, the mic uses the browser's dictation.
   */
  transcription?: Exclude<TranscriptionModel, string>;
  /** Files users can attach. On by default: images, PDF and text up to 10 MB. `false` turns it off. */
  attachments?: AttachmentsConfig | false;
}

/** `auth` is required once a user type is registered, `state` once a state type is (see {@link Register}). */
export type AgentConfig<TOOLS extends ToolSet = ToolSet> = AgentOptions<TOOLS> &
  (Register extends { user: object } ? { auth: AuthHook } : { auth?: AuthHook }) &
  (Register extends { state: object } ? { state: StateHook } : { state?: StateHook });

/** A reply on the server, without a browser: a briefing, an eval, a job waking a thread. */
export interface RunInput {
  /**
   * Who the agent runs as: what `auth` would return for them. Required when the agent has `auth`;
   * `owner`, `access`, `state` and every tool see it as if they had sent the message themselves.
   */
  user?: Caller;
  /** The thread to add to. Defaults to a new one. With a store, the reply is saved to it. */
  threadId?: string;
  /**
   * A user message: text, or a whole UI message (e.g. with `metadata` that marks it as sent by a
   * job). With a store, an assistant message answers approvals pending in the thread.
   */
  message: string | UIMessage;
  /** Hints for `context`, as the browser would send them. */
  client?: ClientContext;
  /** Becomes `context.request`, if your tools need one. */
  request?: Request;
  abortSignal?: AbortSignal;
}

export interface RunResult {
  threadId: string;
  /** `completed`, or `aborted` when `abortSignal` fired. A failed reply throws instead. */
  status: "completed" | "aborted";
  /** The reply. Tools waiting for approval are in it, in state `approval-requested`. */
  message: LoomUIMessage;
  /** The reply's text. */
  text: string;
  /** The whole thread. */
  messages: LoomUIMessage[];
}

export interface Agent<TOOLS extends ToolSet = ToolSet> {
  readonly config: AgentConfig;
  /**
   * Web-standard handler. POST `{ id, message }` to chat (with a store, the server keeps the
   * history), or `{ id, messages }` without one. GET `?threadId=` loads a stored thread.
   */
  fetch(request: Request): Promise<Response>;
  /**
   * Runs the agent on the server as `user`, without a request or `auth`: the same `owner`,
   * `access`, `state`, hooks and store as a chat. Resolves when the reply ends; throws when it fails.
   */
  run(input: RunInput): Promise<RunResult>;
  /** Types only: the tools defined in `agent.ts`, for the registry's generated types. */
  readonly "~tools"?: TOOLS;
}

/** What a reply needs, from a browser request or from `run`. */
interface ChatInput {
  user: LoomUser | null;
  threadId: string;
  request?: Request;
  abortSignal?: AbortSignal;
  /** The newest message, with a store. */
  message?: unknown;
  /** The whole conversation, without one. */
  messages?: unknown;
  client: ClientContext;
  /** Called with the end event, after `onEnd`. */
  done?: (end: EndEvent) => void;
}

export function defineAgent<const TOOLS extends ToolSet = {}>(input: AgentConfig<TOOLS>): Agent<TOOLS> {
  const config = input as AgentConfig;
  if (typeof (config.model as unknown) === "string") {
    throw new TypeError(
      `Loom: "model" must be a model instance, e.g. anthropic("${String(config.model)}"). ` +
        "Model strings are not resolved implicitly.",
    );
  }
  if (config.auth !== undefined && config.store && !config.owner) {
    throw new Error(
      "Loom: this agent has auth and a store, so set owner(user) to say whose threads are whose, " +
        "e.g. owner: (user) => user.id. Without it, callers' threads would not be kept apart.",
    );
  }
  if (config.owner && !config.auth) {
    throw new Error("Loom: owner needs auth. Without auth there is no caller to own a thread.");
  }

  checkComposerOptions(config);
  const allTools = collectTools(config);
  const store = config.store;
  // Built on the first chat request: an agent from agent.ts is only complete once its folder's tools are merged in.
  let runner: ToolLoopAgent<CallOptions, ToolSet> | undefined;

  /** Where a thread is stored: under its owner when the agent has auth, else under the thread id alone. */
  const threadKey = (user: LoomUser | null, threadId: string) => {
    if (!config.owner || !user) return threadId;
    const owner = config.owner(user);
    if (typeof owner !== "string" || owner === "") {
      throw new Error("Loom: owner(user) must return a non-empty string.");
    }
    return `${owner}/${threadId}`;
  };

  async function chat(input: ChatInput): Promise<Response> {
    if (!runner) {
      const built = createRunner(config, allTools);
      if (built instanceof Error) {
        console.error(built.message);
        return error(500, built.message);
      }
      runner = built;
    }

    const { user, threadId, request } = input;
    let key: string;
    try {
      key = threadKey(user, threadId);
    } catch (e) {
      console.error(e);
      return error(500, (e as Error).message);
    }

    let uiMessages: LoomUIMessage[];
    if (store) {
      // The stored thread is the record. Only the newest message comes from the client: a user
      // message, or the user's answers to approvals that are pending in the stored thread.
      let message: LoomUIMessage;
      try {
        [message] = await validateUIMessages<LoomUIMessage>({ messages: [input.message], tools: allTools });
      } catch {
        return error(400, "Invalid message");
      }
      const stored = ((await store.load(key)) ?? []) as LoomUIMessage[];
      const merged = applyMessage(stored, message);
      if (typeof merged === "string") return error(400, merged);
      uiMessages = merged;
    } else {
      // Nothing is stored, so the client holds the conversation.
      if (!Array.isArray(input.messages)) return error(400, "Expected a JSON body of { id, messages }");
      try {
        uiMessages = await validateUIMessages<LoomUIMessage>({ messages: input.messages, tools: allTools });
      } catch {
        return error(400, "Invalid messages");
      }
    }

    const caller = { user, threadId, ...(request && { request }) } as CallerContext;

    // A new user message: check its files, and fill in its command and mentions on the server.
    if (uiMessages.at(-1)?.role === "user") {
      const prepared = await prepareUserMessage(uiMessages.at(-1)!, config, caller);
      if (typeof prepared === "string") return error(400, prepared);
      uiMessages = [...uiMessages.slice(0, -1).map((m) => (store ? m : stripServerFields(m))), prepared];
    }

    const denied = await deniedTools(config, allTools, caller);
    // A connector that cannot run safely (e.g. a table without row level security) fails the request here.
    let notes: string[];
    try {
      notes = await connectorInstructions(config, caller, denied);
    } catch (e) {
      console.error(e);
      return error(500, e instanceof Error ? e.message : "A connector failed to start");
    }

    // The request is accepted. Once `state` returns, `onEnd` runs exactly once.
    let state: LoomState;
    try {
      state = config.state ? await config.state(caller) : ({} as LoomState);
    } catch (e) {
      if (e instanceof Response) return e;
      console.error(e);
      return error(500, "The agent failed to start");
    }
    const context = { ...caller, state } as ToolContext;

    let ended = false;
    const end = async (event: EndEvent) => {
      if (ended) return;
      ended = true;
      await safely("onEnd", () => config.onEnd?.(event, context));
      input.done?.(event);
    };
    const report = (e: unknown) => {
      if (!config.onError) {
        console.error(e);
        return "An error occurred.";
      }
      try {
        return config.onError(e, context) || "An error occurred.";
      } catch (hookError) {
        console.error(hookError);
        return "An error occurred.";
      }
    };
    const fail = async (e: unknown) => {
      const shown = report(e);
      await end({ status: "failed", error: e, messages: uiMessages });
      return error(500, shown);
    };

    let model: AgentModel;
    try {
      model = typeof config.model === "function" ? await config.model(context) : config.model;
      if (!model || typeof (model as unknown) !== "object") {
        throw new TypeError("Loom: model(ctx) must return a model instance.");
      }
    } catch (e) {
      return fail(e);
    }

    const startedAt = Date.now();
    const name = modelName(model);
    // After an approval the reply continues the last assistant message: carry its totals forward.
    const last = uiMessages.at(-1);
    const previous = last?.role === "assistant" ? last.metadata : undefined;
    try {
      return await createAgentUIStreamResponse({
        agent: runner,
        uiMessages,
        options: { context, client: input.client, denied, notes, model },
        abortSignal: input.abortSignal,
        convertDataPart,
        originalMessages: uiMessages,
        generateMessageId: generateId,
        messageMetadata: ({ part }): LoomMessageMetadata | undefined => {
          if (part.type === "start") return { createdAt: previous?.createdAt ?? startedAt, model: name };
          if (part.type === "finish") {
            return {
              usage: addUsage(previous?.usage, compactUsage(part.totalUsage)),
              finishReason: part.finishReason,
              durationMs: (previous?.durationMs ?? 0) + Date.now() - startedAt,
            };
          }
          return undefined;
        },
        ...(config.onStepEnd && {
          onStepEnd: (step: StepEndEvent) => safely("onStepEnd", () => config.onStepEnd!(step, context)),
        }),
        onError: report,
        onEnd: async ({ messages, responseMessage, outcome, isAborted }) => {
          let status: EndEvent["status"] =
            outcome.status === "failed" ? "failed" : outcome.status === "aborted" || isAborted ? "aborted" : "completed";
          let failure = outcome.status === "failed" ? outcome.error : undefined;
          if (store) {
            try {
              await store.save(key, messages);
            } catch (e) {
              console.error(e);
              status = "failed";
              failure = e;
            }
          }
          await end({ status, ...(status === "failed" && { error: failure }), message: responseMessage, messages });
        },
      });
    } catch (e) {
      // Thrown before the stream started, e.g. by `context` or the model's setup.
      return fail(e);
    }
  }

  return {
    config,
    async fetch(request) {
      let user: LoomUser | null = null;
      if (config.auth) {
        try {
          user = (await config.auth(request)) ?? null;
        } catch (e) {
          if (e instanceof Response) return e;
          throw e;
        }
        if (!user) return error(401, "Unauthorized");
      }

      // Composer endpoints: what the chat box may show, @ suggestions, and voice transcription.
      const query = new URL(request.url).searchParams;
      if (request.method === "GET" && query.has("config")) return Response.json(composerConfig(config));
      if (request.method === "GET" && query.has("mentions")) {
        const threadId = query.get("threadId") ?? "";
        const ctx = { user, threadId: THREAD_ID.test(threadId) ? threadId : "", request } as CallerContext;
        return searchMentions(config, query.get("mentions") ?? "", ctx);
      }
      if (request.method === "POST" && query.has("transcribe")) return transcribeAudio(config, request);

      if (request.method === "GET" || request.method === "DELETE") {
        if (request.method === "GET" && query.has("threads")) {
          // `threads: null` means the server keeps no list for this caller, and the browser keeps its
          // own: without a store, or without auth (a thread id is then the only secret, so threads
          // are never listed). A normal answer, so it is not an error in the browser's console.
          if (!store || !user) return Response.json({ threads: null });
          const limit = Math.min(Number(query.get("limit")) || 50, 100);
          const before = Number(query.get("before")) || undefined;
          let prefix: string;
          try {
            prefix = threadKey(user, "");
          } catch (e) {
            console.error(e);
            return error(500, (e as Error).message);
          }
          return Response.json({ threads: await store.list(prefix, { limit, before }) });
        }

        const threadId = query.get("threadId");
        if (!threadId || !THREAD_ID.test(threadId)) return error(400, "Missing or invalid threadId");
        if (!store) {
          if (request.method === "DELETE") return error(404, "This agent has no store");
          // Nothing is saved; `stored: false` tells useAgent to keep the history itself.
          return Response.json({ messages: [], stored: false });
        }
        let key: string;
        try {
          key = threadKey(user, threadId);
        } catch (e) {
          console.error(e);
          return error(500, (e as Error).message);
        }
        if (request.method === "DELETE") {
          await store.delete(key);
          return new Response(null, { status: 204 });
        }
        const messages = (await store.load(key)) ?? [];
        return Response.json({ messages, stored: true });
      }

      if (request.method !== "POST") {
        return error(405, "Method not allowed", { Allow: "GET, POST, DELETE" });
      }

      const body = (await request.json().catch(() => null)) as {
        id?: unknown;
        message?: unknown;
        messages?: unknown;
        context?: unknown;
      } | null;
      if (!body || typeof body.id !== "string") {
        return error(400, "Expected a JSON body of { id, message } or { id, messages }");
      }
      if (!THREAD_ID.test(body.id)) return error(400, "Invalid thread id");

      return chat({
        user,
        threadId: body.id,
        request,
        abortSignal: request.signal,
        message: body.message ?? (Array.isArray(body.messages) ? body.messages.at(-1) : undefined),
        messages: body.messages,
        client: clientContext(body.context),
      });
    },

    async run(input) {
      const user = (input.user ?? null) as LoomUser | null;
      if (config.auth !== undefined && !user) {
        throw new TypeError("Loom: this agent has auth, so run() needs the user to run as.");
      }
      const threadId = input.threadId ?? newThreadId();
      if (!THREAD_ID.test(threadId)) throw new TypeError("Loom: invalid threadId. Use letters, numbers, - and _.");
      const message: UIMessage =
        typeof input.message === "string"
          ? { id: generateId(), role: "user", parts: [{ type: "text", text: input.message }] }
          : { ...input.message, id: input.message.id || generateId() };

      let finished!: (end: EndEvent) => void;
      const done = new Promise<EndEvent>((resolve) => (finished = resolve));
      const res = await chat({
        user,
        threadId,
        request: input.request,
        abortSignal: input.abortSignal,
        message,
        messages: [message],
        client: clientContext(input.client),
        done: finished,
      });
      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Loom: the run was refused (${res.status}).`);
      }
      // Reading the stream to its end is what runs the agent; the end event carries the result.
      await res.body.pipeTo(new WritableStream());
      const end = await done;
      if (end.status === "failed") {
        throw end.error instanceof Error ? end.error : new Error(`Loom: the run failed: ${String(end.error)}`);
      }
      const reply = end.message ?? ({ id: "", role: "assistant", parts: [] } as LoomUIMessage);
      return {
        threadId,
        status: end.status,
        message: reply,
        text: reply.parts.map((p) => (p.type === "text" ? p.text : "")).join(""),
        messages: end.messages,
      };
    },
  };
}

export interface AgentFolder {
  name: string;
  instructions?: string;
  /** Every module under `tools/`, with its path relative to `tools/` (e.g. `billing/refund.ts`). */
  tools?: ToolFile[];
}

export interface ToolFile {
  path: string;
  module: Record<string, unknown>;
}

/**
 * Merges an agent folder's `instructions.md` and `tools/` into the agent from its `agent.ts`.
 * Called by the registry that `loom gen` writes; you rarely call it yourself.
 *
 * Tool names: a default export is named after its file (`lookup-order.ts` → `lookupOrder`; an
 * `index` file after its folder), and each named export that is a tool by its export name.
 * Folders only organize; they never change a name, so moving a file can't rename a tool.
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
  const from = new Map<string, string>();
  const add = (name: string, value: unknown, file: string) => {
    const clash = from.get(name);
    if (clash) {
      throw new Error(`Loom: ${where}/tools/${file} and tools/${clash} both define the tool "${name}".`);
    }
    if (config.tools && Object.hasOwn(config.tools, name)) {
      throw new Error(`Loom: ${where} defines the tool "${name}" in both agent.ts and tools/${file}.`);
    }
    from.set(name, file);
    tools[name] = value as ToolSet[string];
  };

  for (const { path: file, module } of folder.tools ?? []) {
    let found = 0;
    for (const [key, value] of Object.entries(module)) {
      if (key === "default") {
        if (!isTool(value)) {
          throw new TypeError(`Loom: ${where}/tools/${file} must default-export tool({ ... })`);
        }
        add(toolNameFromPath(file), value, file);
        found++;
      } else if (isTool(value)) {
        add(key, value, file);
        found++;
      }
    }
    if (found === 0) {
      throw new TypeError(
        `Loom: ${where}/tools/${file} exports no tools. Export tool({ ... }) as default or by name, or start the file name with "_".`,
      );
    }
  }

  // A toolset without a tool list takes the tools under tools/<toolset name>/.
  const toolsets =
    config.toolsets &&
    Object.fromEntries(
      Object.entries(config.toolsets).map(([name, set]) => [
        name,
        set.tools
          ? set
          : { ...set, tools: [...from].filter(([, file]) => file.startsWith(`${name}/`)).map(([tool]) => tool) },
      ]),
    );

  return defineAgent({
    ...config,
    instructions: config.instructions ?? folder.instructions,
    tools: { ...tools, ...config.tools },
    ...(toolsets && { toolsets }),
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

function collectTools(config: AgentConfig): ToolSet {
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

/** What each request hands the agent: the tool context, the browser's hints, the tools this caller may not use, and the model. */
type CallOptions = { context: ToolContext; client: ClientContext; denied: string[]; notes: string[]; model: AgentModel };

/** Each connector's instructions for this request, skipping connectors whose tools are all denied. */
async function connectorInstructions(config: AgentConfig, context: CallerContext, denied: string[]): Promise<string[]> {
  const used = (config.connectors ?? []).filter(
    (c) => c.instructions && Object.keys(c.tools).some((name) => !denied.includes(name)),
  );
  const notes = await Promise.all(used.map((c) => c.instructions!(context)));
  return notes.filter((n): n is string => Boolean(n));
}

/**
 * The AI SDK agent behind a Loom agent. Built once; the caller reaches it per request as call
 * `options`, which `prepareCall` hands to every tool as its context, leaving out denied tools.
 */
function createRunner(config: AgentConfig, agentTools: ToolSet): ToolLoopAgent<CallOptions, ToolSet> | Error {
  let rules: Record<string, Approval>;
  let toolsets: Map<string, string[]>;
  try {
    rules = approvalRules(config, agentTools);
    checkNames("access", config.access, agentTools);
    toolsets = resolveToolsets(config, agentTools);
  } catch (e) {
    return e as Error;
  }
  const secret = Object.keys(rules).length > 0 ? approvalSecret(config) : undefined;
  if (secret instanceof Error) return secret;

  // Tools in a toolset stay out of each step until the model loads the toolset.
  const hidden = new Set([...toolsets.values()].flat());
  const tools: ToolSet = toolsets.size ? { ...agentTools, [LOAD_TOOLS]: loadToolsTool(config, toolsets) } : agentTools;
  const names = Object.keys(tools);

  const { onToolExecutionStart: onToolStart, onToolExecutionEnd: onToolEnd } = config;
  return new ToolLoopAgent<CallOptions, ToolSet>({
    // Every call sets its own model in prepareCall; this one is never called.
    model: typeof config.model === "function" ? PER_REQUEST_MODEL : config.model,
    instructions: config.instructions,
    tools,
    ...(onToolStart && {
      onToolExecutionStart: ({ toolContext, ...event }) =>
        safely("onToolExecutionStart", () => onToolStart(event, toolContext as ToolContext)),
    }),
    ...(onToolEnd && {
      onToolExecutionEnd: ({ toolContext, ...event }) =>
        safely("onToolExecutionEnd", () => onToolEnd(event as ToolEndEvent, toolContext as ToolContext)),
    }),
    ...(config.maxSteps !== undefined && { stopWhen: isStepCount(config.maxSteps) }),
    ...(secret && {
      toolApproval: toolApproval(rules),
      experimental_toolApprovalSecret: secret,
    }),
    prepareCall: async ({ options, ...call }) => {
      // Denied tools are left out of the call, not just hidden: the AI SDK refuses calls to them.
      const allowed = options.denied.length
        ? Object.fromEntries(Object.entries(tools).filter(([name]) => !options.denied.includes(name)))
        : tools;
      const extra = await config.context?.({ ...options.context, client: options.client });
      const instructions = [config.instructions, ...options.notes, extra].filter(Boolean).join("\n\n");
      return {
        ...call,
        model: options.model,
        tools: allowed,
        ...(instructions && { instructions }),
        toolsContext: Object.fromEntries(
          names.map((name) => [name, name === LOAD_TOOLS ? { ...options.context, denied: options.denied } : options.context]),
        ),
        ...(hidden.size > 0 && {
          prepareStep: ({ messages }: { messages: ModelMessage[] }) => {
            const loaded = loadedTools(messages, toolsets);
            return { activeTools: Object.keys(allowed).filter((name) => !hidden.has(name) || loaded.has(name)) };
          },
        }),
      };
    },
  });
}

/** Each toolset's tool names, checked against the agent's tools. */
function resolveToolsets(config: AgentConfig, tools: ToolSet): Map<string, string[]> {
  const sets = new Map<string, string[]>();
  if (config.toolsets && Object.hasOwn(tools, LOAD_TOOLS)) {
    throw new Error(`Loom: "${LOAD_TOOLS}" is Loom's tool for loading toolsets. Rename your tool.`);
  }
  for (const [name, set] of Object.entries(config.toolsets ?? {})) {
    const members = set.tools ?? [];
    if (members.length === 0) {
      throw new Error(`Loom: the toolset "${name}" has no tools. List them, or put them in tools/${name}/.`);
    }
    checkNames(`the toolset "${name}"`, Object.fromEntries(members.map((m) => [m, true])), tools);
    sets.set(name, members);
  }
  return sets;
}

/** The built-in tool that loads a toolset. Its input is one of the agent's toolset names. */
function loadToolsTool(config: AgentConfig, toolsets: Map<string, string[]>) {
  const list = Object.entries(config.toolsets ?? {})
    .map(([name, set]) => `- ${name}: ${set.description}`)
    .join("\n");
  return aiTool({
    description: `Load a set of tools before you use them. Load one when the request needs it; it stays loaded for this conversation.\n\n${list}`,
    inputSchema: jsonSchema<{ toolset: string }>({
      type: "object",
      properties: { toolset: { type: "string", enum: [...toolsets.keys()] } },
      required: ["toolset"],
      additionalProperties: false,
    }),
    execute: async ({ toolset }, { context }) => {
      const denied = (context as { denied?: string[] } | undefined)?.denied ?? [];
      const tools = (toolsets.get(toolset) ?? []).filter((name) => !denied.includes(name));
      return { toolset, tools };
    },
  });
}

/** Tools from the toolsets the model has loaded so far in this thread. */
function loadedTools(messages: ModelMessage[], toolsets: Map<string, string[]>) {
  const loaded = new Set<string>();
  for (const message of messages) {
    if (message.role !== "assistant" || typeof message.content === "string") continue;
    for (const part of message.content) {
      if (part.type !== "tool-call" || part.toolName !== LOAD_TOOLS) continue;
      const name = (part.input as { toolset?: unknown } | undefined)?.toolset;
      for (const tool of toolsets.get(String(name)) ?? []) loaded.add(tool);
    }
  }
  return loaded;
}

/** The tools this caller may not use: each tool's own `access`, overridden by the agent's. */
async function deniedTools(config: AgentConfig, tools: ToolSet, context: CallerContext): Promise<string[]> {
  const rules: Record<string, Access> = {};
  for (const [name, t] of Object.entries(tools)) {
    const access = toolPolicy(t)?.access;
    if (access) rules[name] = access;
  }
  Object.assign(rules, config.access);
  const entries = Object.entries(rules);
  const allowed = await Promise.all(entries.map(([, rule]) => rule(context.user, context)));
  return entries.filter((_, i) => !allowed[i]).map(([name]) => name);
}

/** The browser's hints: a plain JSON object of at most 8 KB, or nothing. */
function clientContext(value: unknown): ClientContext {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  return JSON.stringify(value).length <= 8192 ? (value as ClientContext) : {};
}

function checkNames(setting: string, names: Record<string, unknown> | undefined, tools: ToolSet) {
  const unknown = Object.keys(names ?? {}).filter((name) => !Object.hasOwn(tools, name));
  if (unknown.length > 0) {
    throw new Error(
      `Loom: ${setting} lists tools this agent does not have: ${unknown.join(", ")}. ` +
        `Tools: ${Object.keys(tools).join(", ") || "none"}.`,
    );
  }
}

/**
 * The effective approval rule per tool: a connector's default, then the tool's own `approval`,
 * then the agent's `approval` setting, which wins.
 */
function approvalRules(config: AgentConfig, tools: ToolSet) {
  checkNames("approval", config.approval, tools);
  const rules: Record<string, Approval> = {};
  for (const c of config.connectors ?? []) Object.assign(rules, c.approval);
  for (const [name, t] of Object.entries(tools)) {
    const approval = toolPolicy(t)?.approval;
    if (approval !== undefined) rules[name] = approval;
  }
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
        : async (input: unknown, { toolContext }: { toolContext: ToolContext }) =>
            (await (rule as Exclude<Approval, boolean>)(input, toolContext)) ? "user-approval" : undefined,
    ]),
  ) as ToolApprovalConfiguration<ToolSet, any>;
}

let devSecret: string | undefined;
let warnedDevSecret = false;

function approvalSecret(config: AgentConfig): string | Error {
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

/**
 * Thread ids are plain: no "/", so `user/thread` keys stay unambiguous and one user's threads can
 * never be listed under another's prefix.
 */
const THREAD_ID = /^[A-Za-z0-9_-]{1,128}$/;

/** 128 random bits. Without `auth`, the thread id is what keeps a conversation private. */
function newThreadId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Runs one of the app's hooks. A hook that throws is logged; it never breaks the reply. */
async function safely(hook: string, run: () => unknown) {
  try {
    await run();
  } catch (e) {
    console.error(`loom: ${hook} threw`, e);
  }
}

/** Stands in for a model chosen per request: `prepareCall` always replaces it. */
const PER_REQUEST_MODEL = new Proxy({} as AgentModel, {
  get(_target, key) {
    if (key === "then") return undefined;
    throw new Error("Loom: the agent's model is chosen per request; this placeholder is never called.");
  },
});

function error(status: number, message: string, headers?: HeadersInit) {
  return Response.json({ error: message }, { status, headers });
}
