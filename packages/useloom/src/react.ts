"use client";

import { useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  getToolName,
  isToolUIPart,
  lastAssistantMessageIsCompleteWithApprovalResponses,
} from "ai";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ClientContext, LoomMessageMetadata, LoomUIMessage } from "./agent";
import type { ComposerConfig, Mention } from "./composer";
import type { AgentName, AgentUIMessage } from "./registry";
import { threadTitle, type ThreadSummary } from "./store";

export type { ComposerConfig, Mention } from "./composer";
export type { ThreadSummary } from "./store";
export type { AgentName, AgentUIMessage } from "./registry";

/** A message to send: text, plus optional files, @mentions and a / command. */
export interface AgentMessageInput {
  text: string;
  files?: File[];
  mentions?: Mention[];
  command?: { name: string; args: string };
}

/** A tool call waiting for the user to approve or deny it. */
export interface PendingApproval {
  approvalId: string;
  toolCallId: string;
  toolName: string;
  input: unknown;
}

const SERVER_THREAD_ID = "loom-server-render";

export type ThreadUsage = Required<Pick<NonNullable<LoomMessageMetadata["usage"]>, "inputTokens" | "outputTokens" | "totalTokens">>;

export interface UseAgentOptions {
  /**
   * Endpoint for the agent. Defaults to `/api/agents/<name>`. Put your own scope in the path, e.g.
   * `/api/w/${workspaceId}/agents/support`, for your `auth` to read and check. The thread this
   * browser remembers is kept per endpoint, so each workspace resumes its own conversation.
   */
  api?: string;
  /**
   * Headers sent with every request to the agent, e.g. `{ "x-workspace": id }`, for your `auth`
   * to read and check. Cookies are sent as usual. Never trust them for access without checking.
   */
  headers?: Record<string, string>;
  /**
   * Use this thread. When omitted, Loom remembers the thread per agent in localStorage,
   * so a page refresh resumes the same conversation.
   */
  threadId?: string;
  /** Remember the thread across page loads. Default true. */
  persist?: boolean;
  /**
   * Load the list of past threads into `threads`. With `auth` on the agent the server lists the
   * user's threads; without it, Loom lists the threads this browser started. Default false.
   */
  listThreads?: boolean;
  /** Load what the agent offers the chat box (commands, mentions, voice, attachments) into `composer`. Default false. */
  composer?: boolean;
  /**
   * Where the user is, sent with every message, e.g. `{ page: "/orders/42" }`. The agent's
   * `context` hook reads it as `ctx.client`, a hint it should not trust for access. JSON, up to 8 KB.
   */
  context?: ClientContext;
}

/** What `useAgent` returns, with messages typed for the named agent. */
export type UseAgent<Name extends string = string> = Omit<ReturnType<typeof useAgentChat>, "messages" | "setMessages"> & {
  messages: AgentUIMessage<Name>[];
  setMessages: (
    messages: AgentUIMessage<Name>[] | ((messages: AgentUIMessage<Name>[]) => AgentUIMessage<Name>[]),
  ) => void;
};

/**
 * Chat with a Loom agent. Returns the AI SDK's `useChat` helpers, plus:
 * - `threadId`, `newThread()`, and `isLoadingHistory` for saved conversations
 * - `threads`, `openThread(id)`, `deleteThread(id)` for past conversations (with `listThreads`)
 * - `pendingApprovals`, `approve(id)`, and `deny(id, reason)` for tools that need approval;
 *   the conversation continues on its own once every pending call is answered
 * - `usage`: token totals for the thread. Each assistant message's `metadata` has its own.
 * - `send({ text, files, mentions, command })`, `searchMentions(query)` and `transcribe(audio)`, plus
 *   `composer` (with `composer: true`) for the agent's commands, mentions, voice and attachments
 *
 * With the registry `loom gen` writes, the name is checked and tool calls are typed per agent.
 */
export function useAgent<const Name extends AgentName>(name: Name, options: UseAgentOptions = {}): UseAgent<Name> {
  return useAgentChat(name, options) as unknown as UseAgent<Name>;
}

function useAgentChat(name: string, options: UseAgentOptions) {
  const api = options.api ?? `/api/agents/${encodeURIComponent(name)}`;
  const persist = options.persist !== false && options.threadId === undefined;
  // Remembered per endpoint: a custom `api` usually carries a scope (a workspace), and each scope
  // has its own threads.
  const scope = options.api === undefined ? name : options.api;
  const storageKey = `loom:thread:${scope}`;
  const threadsKey = `loom:threads:${scope}`;
  const listing = options.listThreads === true;
  // Read when each request is sent, so the latest headers go with it.
  const headersRef = useRef(options.headers);
  headersRef.current = options.headers;

  // No randomness on the server: prerendering (e.g. Next's cacheComponents) rejects it. The id is
  // never rendered, so the browser creating its own on first render causes no hydration mismatch.
  const initialThreadId = (key: string) =>
    typeof window === "undefined" ? SERVER_THREAD_ID : ((persist ? readStorage(key) : undefined) ?? createThreadId());
  const [own, setOwn] = useState(() => ({ key: storageKey, id: initialThreadId(storageKey) }));
  // The endpoint changed (another workspace): pick up the thread remembered for it.
  if (own.key !== storageKey) setOwn({ key: storageKey, id: initialThreadId(storageKey) });
  const ownThreadId = own.key === storageKey ? own.id : SERVER_THREAD_ID;
  const setOwnThreadId = useCallback((id: string) => setOwn({ key: storageKey, id }), [storageKey]);
  const threadId = options.threadId ?? ownThreadId;

  useEffect(() => {
    if (persist && ownThreadId !== SERVER_THREAD_ID) writeStorage(storageKey, ownThreadId);
  }, [persist, storageKey, ownThreadId]);

  // When the agent stores threads, the server owns the history: send only the newest message.
  // Until the first history load answers, send everything; the server then uses only the last one.
  const stored = useRef(false);
  // Read when each request is sent, so the latest context goes with it.
  const context = useRef(options.context);
  context.current = options.context;
  const transport = useMemo(
    () =>
      new DefaultChatTransport<LoomUIMessage>({
        api,
        headers: () => headersRef.current ?? {},
        prepareSendMessagesRequest: ({ id, messages, body, trigger, messageId }) => {
          const extra = context.current ? { context: context.current } : {};
          return {
            body: stored.current
              ? { ...body, ...extra, id, message: messages.at(-1), trigger, messageId }
              : { ...body, ...extra, id, messages, trigger, messageId },
          };
        },
      }),
    [api],
  );
  // useChat keeps the callbacks of the chat it first created, so route onFinish through a ref.
  const finished = useRef<(messages: LoomUIMessage[]) => void>(undefined);
  const chat = useChat<LoomUIMessage>({
    id: threadId,
    transport,
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
    onFinish: ({ messages, isError }) => {
      if (!isError) finished.current?.(messages);
    },
  });
  const { setMessages, addToolApprovalResponse, messages } = chat;

  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  useEffect(() => {
    let cancelled = false;
    setIsLoadingHistory(true);
    loadThread(api, threadId, headersRef.current)
      .then((thread) => {
        if (cancelled) return;
        stored.current = thread.stored;
        // Never replace messages the user already sent while history was loading.
        const saved = thread.messages;
        if (saved.length > 0) setMessages((current) => (current.length ? current : saved));
      })
      .finally(() => {
        if (!cancelled) setIsLoadingHistory(false);
      });
    return () => {
      cancelled = true;
    };
  }, [api, threadId, setMessages]);

  const newThread = useCallback(() => setOwnThreadId(createThreadId()), [setOwnThreadId]);
  /** Switches to a past thread. Has no effect when `threadId` is passed in as an option. */
  const openThread = useCallback((id: string) => setOwnThreadId(id), [setOwnThreadId]);

  const [threads, setThreads] = useState<ThreadSummary[]>([]);
  const refreshThreads = useCallback(async () => {
    if (!listing) return;
    const listed = await fetchThreads(api, headersRef.current);
    setThreads(listed ?? readThreads(threadsKey));
  }, [api, listing, threadsKey]);
  useEffect(() => {
    void refreshThreads();
  }, [refreshThreads]);

  // When a reply finishes, remember the thread in this browser (for agents the server cannot
  // list) and refresh the list, so a new conversation appears in it.
  const remember = options.persist !== false;
  useEffect(() => {
    finished.current = (all) => {
      if (remember) rememberThread(threadsKey, { id: threadId, title: threadTitle(all), updatedAt: Date.now() });
      void refreshThreads();
    };
  }, [remember, threadsKey, threadId, refreshThreads]);

  const deleteThread = useCallback(
    async (id: string) => {
      await fetch(withQuery(api, `threadId=${encodeURIComponent(id)}`), {
        method: "DELETE",
        headers: headersRef.current,
      }).catch(() => undefined);
      forgetThread(threadsKey, id);
      if (id === ownThreadId) setOwnThreadId(createThreadId());
      await refreshThreads();
    },
    [api, threadsKey, ownThreadId, setOwnThreadId, refreshThreads],
  );

  const approve = useCallback(
    (approvalId: string, reason?: string) => addToolApprovalResponse({ id: approvalId, approved: true, reason }),
    [addToolApprovalResponse],
  );
  const deny = useCallback(
    (approvalId: string, reason?: string) => addToolApprovalResponse({ id: approvalId, approved: false, reason }),
    [addToolApprovalResponse],
  );

  const [composer, setComposer] = useState<ComposerConfig | null>(null);
  useEffect(() => {
    if (!options.composer) return;
    let cancelled = false;
    fetch(withQuery(api, "config"), { headers: headersRef.current })
      .then((res) => (res.ok ? (res.json() as Promise<ComposerConfig>) : null))
      // An older server (or another endpoint) may answer with something else: show only the basics then.
      .then((config) => !cancelled && setComposer(config && Array.isArray(config.commands) ? config : null))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [api, options.composer]);

  const searchMentions = useCallback(
    async (query: string): Promise<Mention[]> => {
      try {
        const res = await fetch(withQuery(api, `mentions=${encodeURIComponent(query)}&threadId=${encodeURIComponent(threadId)}`), {
          headers: headersRef.current,
        });
        if (!res.ok) return [];
        const body = (await res.json()) as { mentions?: Mention[] };
        return Array.isArray(body.mentions) ? body.mentions : [];
      } catch {
        return [];
      }
    },
    [api, threadId],
  );

  /** Sends recorded audio to the agent's transcription model and returns the text. */
  const transcribe = useCallback(
    async (audio: Blob): Promise<string> => {
      const res = await fetch(withQuery(api, "transcribe"), {
        method: "POST",
        headers: { ...headersRef.current, "content-type": audio.type || "application/octet-stream" },
        body: audio,
      });
      if (!res.ok) throw new Error(`Transcription failed (${res.status})`);
      return ((await res.json()) as { text: string }).text;
    },
    [api],
  );

  const { sendMessage } = chat;
  /** Sends text with files, @mentions and a / command. The server fills in what they mean. */
  const send = useCallback(
    async ({ text, files = [], mentions = [], command }: AgentMessageInput) => {
      const parts: LoomUIMessage["parts"] = [];
      for (const file of files) {
        parts.push({ type: "file", mediaType: file.type || "application/octet-stream", filename: file.name, url: await dataUrl(file) });
      }
      if (text) parts.push({ type: "text", text });
      if (command) parts.push({ type: "data-command", data: { name: command.name, args: command.args } });
      for (const m of mentions) parts.push({ type: "data-mention", data: m });
      if (parts.length) await sendMessage({ parts });
    },
    [sendMessage],
  );

  const pendingApprovals = useMemo(() => findPendingApprovals(messages), [messages]);
  const usage = useMemo(() => sumUsage(messages), [messages]);

  return {
    ...chat,
    threadId,
    newThread,
    isLoadingHistory,
    threads,
    openThread,
    deleteThread,
    pendingApprovals,
    approve,
    deny,
    usage,
    composer,
    send,
    searchMentions,
    transcribe,
  };
}

export function findPendingApprovals(messages: LoomUIMessage[]): PendingApproval[] {
  const pending: PendingApproval[] = [];
  for (const message of messages) {
    for (const part of message.parts) {
      if (isToolUIPart(part) && part.state === "approval-requested" && !part.approval.isAutomatic) {
        pending.push({
          approvalId: part.approval.id,
          toolCallId: part.toolCallId,
          toolName: getToolName(part),
          input: part.input,
        });
      }
    }
  }
  return pending;
}

export function sumUsage(messages: LoomUIMessage[]): ThreadUsage {
  const total = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };
  for (const message of messages) {
    const usage = message.metadata?.usage;
    if (!usage) continue;
    total.inputTokens += usage.inputTokens ?? 0;
    total.outputTokens += usage.outputTokens ?? 0;
    total.totalTokens += usage.totalTokens ?? 0;
  }
  return total;
}

/**
 * Fetches a saved thread. `stored` is true when the agent keeps threads on the server: it says so
 * in the answer (older servers answered 404 without a store). Failed requests yield no messages.
 */
export async function loadThread(
  api: string,
  threadId: string,
  headers?: Record<string, string>,
): Promise<{ messages: LoomUIMessage[]; stored: boolean }> {
  try {
    const res = await fetch(withQuery(api, `threadId=${encodeURIComponent(threadId)}`), { headers });
    if (!res.ok) return { messages: [], stored: false };
    const body = (await res.json()) as { messages?: LoomUIMessage[]; stored?: boolean };
    return { messages: Array.isArray(body.messages) ? body.messages : [], stored: body.stored !== false };
  } catch {
    return { messages: [], stored: false };
  }
}

/** The caller's threads from the server, or null when it cannot list them (no store or no auth). */
async function fetchThreads(api: string, headers?: Record<string, string>): Promise<ThreadSummary[] | null> {
  try {
    const res = await fetch(withQuery(api, "threads"), { headers });
    if (!res.ok) return null;
    const body = (await res.json()) as { threads?: ThreadSummary[] };
    return Array.isArray(body.threads) ? body.threads : null;
  } catch {
    return null;
  }
}

function dataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function withQuery(api: string, query: string) {
  return `${api}${api.includes("?") ? "&" : "?"}${query}`;
}

const REMEMBERED_THREADS = 50;

function readThreads(key: string): ThreadSummary[] {
  try {
    const list = JSON.parse(readStorage(key) ?? "[]") as ThreadSummary[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function rememberThread(key: string, thread: ThreadSummary) {
  const list = [thread, ...readThreads(key).filter((t) => t.id !== thread.id)].slice(0, REMEMBERED_THREADS);
  writeStorage(key, JSON.stringify(list));
}

function forgetThread(key: string, id: string) {
  writeStorage(key, JSON.stringify(readThreads(key).filter((t) => t.id !== id)));
}

/** 128 random bits. Without `auth`, the thread id is what keeps a conversation private. */
function createThreadId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function readStorage(key: string) {
  try {
    return globalThis.localStorage?.getItem(key) ?? undefined;
  } catch {
    return undefined;
  }
}

function writeStorage(key: string, value: string) {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    // Storage can be unavailable (private mode, blocked cookies); the thread just won't persist.
  }
}
