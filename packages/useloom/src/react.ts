"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useCallback, useEffect, useMemo, useState } from "react";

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
 * Chat with a Loom agent. Returns the AI SDK's `useChat` helpers, plus `threadId`,
 * `newThread()` to start over, and `isLoadingHistory` while a saved thread loads.
 */
export function useAgent(name: string, options: UseAgentOptions = {}) {
  const api = options.api ?? `/api/agents/${encodeURIComponent(name)}`;
  const persist = options.persist !== false && options.threadId === undefined;
  const storageKey = `loom:thread:${name}`;

  const [ownThreadId, setOwnThreadId] = useState(
    () => (persist ? readStorage(storageKey) : undefined) ?? createThreadId(),
  );
  const threadId = options.threadId ?? ownThreadId;

  useEffect(() => {
    if (persist) writeStorage(storageKey, ownThreadId);
  }, [persist, storageKey, ownThreadId]);

  const transport = useMemo(() => new DefaultChatTransport({ api }), [api]);
  const chat = useChat({ id: threadId, transport });
  const { setMessages } = chat;

  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  useEffect(() => {
    let cancelled = false;
    setIsLoadingHistory(true);
    loadThread(api, threadId)
      .then((saved) => {
        // Never replace messages the user already sent while history was loading.
        if (!cancelled && saved.length > 0) setMessages((current) => (current.length ? current : saved));
      })
      .finally(() => {
        if (!cancelled) setIsLoadingHistory(false);
      });
    return () => {
      cancelled = true;
    };
  }, [api, threadId, setMessages]);

  const newThread = useCallback(() => setOwnThreadId(createThreadId()), []);

  return { ...chat, threadId, newThread, isLoadingHistory };
}

/** Fetches a saved thread. Agents without a store (404) or failed requests yield no messages. */
export async function loadThread(api: string, threadId: string): Promise<UIMessage[]> {
  try {
    const separator = api.includes("?") ? "&" : "?";
    const res = await fetch(`${api}${separator}threadId=${encodeURIComponent(threadId)}`);
    if (!res.ok) return [];
    const body = (await res.json()) as { messages?: UIMessage[] };
    return Array.isArray(body.messages) ? body.messages : [];
  } catch {
    return [];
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
