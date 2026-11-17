"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";

import type { LoomAnswer, LoomToolPart } from "@/lib/loom/types";

/** Every text the kit shows. Override any of them through `LoomProvider`, e.g. to translate. */
export const defaultLabels = {
  title: "Assistant",
  placeholder: "Ask anything…",
  send: "Send",
  stop: "Stop",
  queued: "Sends after the current reply",
  newSession: "New conversation",
  close: "Close",
  open: "Open assistant",
  empty: "How can I help?",
  attach: "Attach files",
  removeAttachment: "Remove",
  copy: "Copy",
  copied: "Copied",
  jumpToLatest: "Jump to latest",
  thinking: "Thinking",
  thought: "Thought",
  compacting: "Tidying up the conversation",
  calling: "Using {names}",
  waitingOnYou: "Waiting for you",
  working: "Working",
  error: "Something went wrong.",
  input: "Input",
  output: "Result",
  approve: "Approve",
  deny: "Deny",
  approvalNeeded: "Needs your approval",
  submit: "Submit",
  answerPlaceholder: "Type an answer…",
  signIn: "Sign in",
  signInCode: "Enter this code",
  openLink: "Open link",
  kinds: {
    approval: "Needs approval",
    question: "Question",
    "sign-in": "Sign in",
    budget: "Budget",
  } as Record<string, string>,
  asked: "Waiting for you",
  callStates: {
    streaming: "Preparing",
    requested: "Queued",
    approval: "Needs approval",
    running: "Running",
    blocked: "Waiting",
    completed: "Done",
    failed: "Failed",
    rejected: "Denied",
    cancelled: "Cancelled",
  } as Record<string, string>,
  outcomes: {
    accepted: "Answered",
    declined: "Declined",
    invalid: "Invalid answer",
    failed: "Failed",
    withdrawn: "Withdrawn",
    interrupted: "Interrupted",
    abandoned: "Abandoned",
    expired: "Expired",
  } as Record<string, string>,
};

export type LoomLabels = typeof defaultLabels;

/** Renders one tool's calls your own way. Return `undefined` to fall back to the default card. */
export type LoomToolRenderer = (part: LoomToolPart) => ReactNode | undefined;

interface LoomContextValue {
  readonly labels: LoomLabels;
  /** Answers interactions. Without it, approvals and questions show read-only. */
  readonly respond?: (answers: readonly LoomAnswer[]) => Promise<unknown>;
  /** Custom renderers by tool name, e.g. `{ get_weather: (part) => <Forecast {...} /> }`. */
  readonly tools: Readonly<Record<string, LoomToolRenderer>>;
}

const LoomContext = createContext<LoomContextValue>({ labels: defaultLabels, tools: {} });

export interface LoomProviderProps {
  readonly labels?: Partial<LoomLabels>;
  readonly respond?: LoomContextValue["respond"];
  readonly tools?: LoomContextValue["tools"];
  readonly children: ReactNode;
}

/** Shares labels, the answer handler and tool renderers with every Loom part inside it. */
export function LoomProvider({ labels, respond, tools, children }: LoomProviderProps) {
  const value = useMemo<LoomContextValue>(
    () => ({ labels: { ...defaultLabels, ...labels }, respond, tools: tools ?? {} }),
    [labels, respond, tools],
  );
  return <LoomContext.Provider value={value}>{children}</LoomContext.Provider>;
}

export function useLoom(): LoomContextValue {
  return useContext(LoomContext);
}
