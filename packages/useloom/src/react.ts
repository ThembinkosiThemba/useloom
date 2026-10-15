"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useMemo } from "react";

export interface UseAgentOptions {
  /** Endpoint for the agent. Defaults to `/api/agents/<name>`. */
  api?: string;
  /** Thread id. A new one is generated when omitted. */
  threadId?: string;
}

/** Chat with a Loom agent. Returns the AI SDK's `useChat` helpers. */
export function useAgent(name: string, options: UseAgentOptions = {}) {
  const api = options.api ?? `/api/agents/${encodeURIComponent(name)}`;
  const transport = useMemo(() => new DefaultChatTransport({ api }), [api]);
  return useChat({ id: options.threadId, transport });
}
