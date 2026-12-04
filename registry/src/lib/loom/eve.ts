import { useCallback, useEffect, useMemo, useRef } from "react";
import { activeTurn, activity } from "eve/events";
import { useEveAgent, type UseEveAgentOptions } from "eve/react";

import type { LoomActivity, LoomChat, LoomMessage } from "@/lib/loom/types";

export interface UseLoomEveOptions extends UseEveAgentOptions {
  /**
   * A new conversation has its session: eve accepted its first message. Save it here, e.g. with
   * `loomTitle(firstMessage)` as its title. Not called for the `initialSession` you resume.
   */
  readonly onSessionStart?: (session: { readonly sessionId: string; readonly firstMessage: LoomMessage }) => void;
  /** The person started a new conversation, from the header, the error notice or `chat.newSession()`. */
  readonly onNewSession?: () => void;
}

/**
 * Connects Loom components to an eve agent. Takes the same options as `useEveAgent`, plus session
 * callbacks, and returns a `LoomChat`; pass it to any Loom chat component. This is the only file in
 * the kit that imports eve.
 *
 * @example
 * const chat = useLoomEve({ agent: "support" });
 * return <LoomThread chat={chat} />;
 */
export function useLoomEve({ onSessionStart, onNewSession, ...options }: UseLoomEveOptions = {}): LoomChat & {
  readonly agent: ReturnType<typeof useEveAgent>;
} {
  const agent = useEveAgent(options);
  const { view } = agent;

  const current = useMemo<LoomActivity>(() => {
    const now = activity(view);
    return now.kind === "waiting-on-tasks" ? { kind: "waiting-on-tasks" } : now;
  }, [view]);

  // The latest callbacks, so effects and newSession don't go stale between renders.
  const callbacks = useRef({ onSessionStart, onNewSession });
  useEffect(() => {
    callbacks.current = { onSessionStart, onNewSession };
  });

  // Each session is announced once; a resumed one already exists in the app.
  const announced = useRef(options.initialSession?.sessionId);
  const sessionId = agent.session?.sessionId;
  const firstMessage = agent.messages.find((message) => message.role === "user");
  useEffect(() => {
    if (!sessionId || !firstMessage || announced.current === sessionId) return;
    announced.current = sessionId;
    callbacks.current.onSessionStart?.({ sessionId, firstMessage });
  }, [sessionId, firstMessage]);

  const { newSession: resetSession } = agent;
  const newSession = useCallback(() => {
    resetSession();
    callbacks.current.onNewSession?.();
  }, [resetSession]);

  return {
    messages: agent.messages,
    status: agent.status,
    activity: current,
    error: agent.error,
    canCancel: activeTurn(view) !== undefined,
    send: agent.send,
    respond: agent.respond,
    cancel: agent.cancel,
    newSession,
    // The full eve binding, for anything the kit doesn't cover (events, resume, compact, end).
    agent,
  };
}
