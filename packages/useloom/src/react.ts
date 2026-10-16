"use client";

import { useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  getToolName,
  isToolUIPart,
  lastAssistantMessageIsCompleteWithApprovalResponses,
} from "ai";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LoomMessageMetadata, LoomUIMessage } from "./agent";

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
  /** Endpoint for the agent. Defaults to `/api/agents/<name>`. */
  api?: string;
  /**
   * Use this thread. When omitted, Loom remembers the thread per agent in localStorage,
   * so a page refresh resumes the same conversation.
   */
  threadId?: string;
  /** Remember the thread across page loads. Default true. */
  persist?: boolean;
}

/**
 * Chat with a Loom agent. Returns the AI SDK's `useChat` helpers, plus:
 * - `threadId`, `newThread()`, and `isLoadingHistory` for saved conversations
 * - `pendingApprovals`, `approve(id)`, and `deny(id, reason)` for tools that need approval;
 *   the conversation continues on its own once every pending call is answered
 * - `usage`: token totals for the thread. Each assistant message's `metadata` has its own.
 */
export function useAgent(name: string, options: UseAgentOptions = {}) {
  const api = options.api ?? `/api/agents/${encodeURIComponent(name)}`;
  const persist = options.persist !== false && options.threadId === undefined;
  const storageKey = `loom:thread:${name}`;

  // No randomness on the server: prerendering (e.g. Next's cacheComponents) rejects it. The id is
  // never rendered, so the browser creating its own on first render causes no hydration mismatch.
  const [ownThreadId, setOwnThreadId] = useState(() =>
    typeof window === "undefined"
      ? SERVER_THREAD_ID
      : ((persist ? readStorage(storageKey) : undefined) ?? createThreadId()),
  );
  const threadId = options.threadId ?? ownThreadId;

  useEffect(() => {
    if (persist) writeStorage(storageKey, ownThreadId);
  }, [persist, storageKey, ownThreadId]);

  // When the agent stores threads, the server owns the history: send only the newest message.
  // Until the first history load answers, send everything; the server then uses only the last one.
  const stored = useRef(false);
  const transport = useMemo(
    () =>
      new DefaultChatTransport<LoomUIMessage>({
        api,
        prepareSendMessagesRequest: ({ id, messages, body, trigger, messageId }) => ({
          body: stored.current
            ? { ...body, id, message: messages.at(-1), trigger, messageId }
            : { ...body, id, messages, trigger, messageId },
        }),
      }),
    [api],
  );
  const chat = useChat<LoomUIMessage>({
    id: threadId,
    transport,
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
  });
  const { setMessages, addToolApprovalResponse, messages } = chat;

  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  useEffect(() => {
    let cancelled = false;
    setIsLoadingHistory(true);
    loadThread(api, threadId)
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

  const newThread = useCallback(() => setOwnThreadId(createThreadId()), []);

  const approve = useCallback(
    (approvalId: string, reason?: string) => addToolApprovalResponse({ id: approvalId, approved: true, reason }),
    [addToolApprovalResponse],
  );
  const deny = useCallback(
    (approvalId: string, reason?: string) => addToolApprovalResponse({ id: approvalId, approved: false, reason }),
    [addToolApprovalResponse],
  );

  const pendingApprovals = useMemo(() => findPendingApprovals(messages), [messages]);
  const usage = useMemo(() => sumUsage(messages), [messages]);

  return { ...chat, threadId, newThread, isLoadingHistory, pendingApprovals, approve, deny, usage };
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
 * Fetches a saved thread. `stored` is true when the agent keeps threads on the server. Agents
 * without a store (404) and failed requests yield no messages.
 */
export async function loadThread(
  api: string,
  threadId: string,
): Promise<{ messages: LoomUIMessage[]; stored: boolean }> {
  try {
    const separator = api.includes("?") ? "&" : "?";
    const res = await fetch(`${api}${separator}threadId=${encodeURIComponent(threadId)}`);
    if (!res.ok) return { messages: [], stored: false };
    const body = (await res.json()) as { messages?: LoomUIMessage[] };
    return { messages: Array.isArray(body.messages) ? body.messages : [], stored: true };
  } catch {
    return { messages: [], stored: false };
  }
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
