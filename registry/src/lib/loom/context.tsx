"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";

import type { LoomAnswer, LoomMessage, LoomToolPart } from "@/lib/loom/types";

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
  messageActions: "Message actions",
  retry: "Retry",
  edit: "Edit",
  feedback: "Rate this reply",
  goodReply: "Good reply",
  badReply: "Bad reply",
  dictate: "Dictate",
  stopDictating: "Stop dictating",
  transcribing: "Transcribing",
  noMatches: "No matches",
  loading: "Loading",
  commands: "Commands",
  searchCommands: "Search commands…",
  chooseAgent: "Choose an agent",
  searchAgents: "Search agents…",
  conversations: "Conversations",
  deleteSession: "Delete {title}",
  confirmDelete: "Delete",
  cancelDelete: "Cancel",
  today: "Today",
  yesterday: "Yesterday",
  previousWeek: "Previous 7 days",
  older: "Older",
  jumpToLatest: "Jump to latest",
  thinking: "Thinking",
  thought: "Thought",
  compacting: "Tidying up the conversation",
  calling: "Using {names}",
  waitingOnYou: "Waiting for you",
  working: "Working",
  error: "Something went wrong.",
  errorMessage: "Try again, or start a new conversation.",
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

/** What a message's actions menu offers besides Copy. Each one shows only when you pass it. */
export interface LoomMessageActions {
  /** Asks again, on the agent's replies. */
  readonly retry?: (message: LoomMessage) => void;
  /** Edits one of the person's messages, e.g. by loading it into the composer. */
  readonly edit?: (message: LoomMessage) => void;
  /** Rates one of the agent's replies. */
  readonly feedback?: (message: LoomMessage, rating: "good" | "bad") => void;
}

interface LoomContextValue {
  readonly labels: LoomLabels;
  /** Answers interactions. Without it, approvals and questions show read-only. */
  readonly respond?: (answers: readonly LoomAnswer[]) => Promise<unknown>;
  /** Custom renderers by tool name, e.g. `{ get_weather: (part) => <Forecast {...} /> }`. */
  readonly tools: Readonly<Record<string, LoomToolRenderer>>;
  readonly messageActions: LoomMessageActions;
}

const LoomContext = createContext<LoomContextValue>({ labels: defaultLabels, tools: {}, messageActions: {} });

export interface LoomProviderProps {
  readonly labels?: Partial<LoomLabels>;
  readonly respond?: LoomContextValue["respond"];
  readonly tools?: LoomContextValue["tools"];
  readonly messageActions?: LoomMessageActions;
  readonly children: ReactNode;
}

/** Shares labels, the answer handler, tool renderers and message actions with every Loom part inside it. */
export function LoomProvider({ labels, respond, tools, messageActions, children }: LoomProviderProps) {
  const value = useMemo<LoomContextValue>(
    () => ({ labels: { ...defaultLabels, ...labels }, respond, tools: tools ?? {}, messageActions: messageActions ?? {} }),
    [labels, respond, tools, messageActions],
  );
  return <LoomContext.Provider value={value}>{children}</LoomContext.Provider>;
}

export function useLoom(): LoomContextValue {
  return useContext(LoomContext);
}
