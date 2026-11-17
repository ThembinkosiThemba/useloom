"use client";

import { getToolName, isToolUIPart, type DynamicToolUIPart, type ToolUIPart } from "ai";
import { Streamdown } from "streamdown";
import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import type { LoomUIMessage } from "../agent";
import { LOAD_TOOLS } from "../names";
import type { AgentName } from "../registry";
import { useAgent, type UseAgentOptions } from "../react";
import { Composer } from "./composer";
import { STREAMDOWN_CSS } from "./streamdown-css";
import { CSS } from "./styles";

export type AgentToolPart = ToolUIPart | DynamicToolUIPart;
export type AgentTheme = "system" | "light" | "dark";

export interface AgentLabels {
  title: string;
  placeholder: string;
  send: string;
  stop: string;
  newChat: string;
  history: string;
  back: string;
  close: string;
  open: string;
  empty: string;
  untitled: string;
  noThreads: string;
  deleteThread: string;
  approve: string;
  deny: string;
  approvalNeeded: string;
  pendingApproval: string;
  running: string;
  done: string;
  failed: string;
  denied: string;
  error: string;
  retry: string;
  loading: string;
  attach: string;
  removeAttachment: string;
  voice: string;
  stopVoice: string;
  listening: string;
  transcribing: string;
  voiceFailed: string;
  commands: string;
  mentions: string;
  /** "{name}" is replaced with the file name. */
  fileNotAccepted: string;
  /** "{name}" is replaced with the file name. */
  fileTooLarge: string;
}

export const defaultLabels: AgentLabels = {
  title: "Assistant",
  placeholder: "Ask anything…",
  send: "Send",
  stop: "Stop",
  newChat: "New chat",
  history: "Past chats",
  back: "Back to chat",
  close: "Close",
  open: "Open assistant",
  empty: "How can I help?",
  untitled: "New chat",
  noThreads: "No past chats yet.",
  deleteThread: "Delete chat",
  approve: "Approve",
  deny: "Deny",
  approvalNeeded: "This needs your approval before it runs.",
  pendingApproval: "Approve or deny the request above to continue.",
  running: "Running",
  done: "Done",
  failed: "Failed",
  denied: "Denied",
  error: "Something went wrong.",
  retry: "Try again",
  loading: "Loading conversation…",
  attach: "Attach files",
  removeAttachment: "Remove",
  voice: "Voice input",
  stopVoice: "Stop recording",
  listening: "Listening…",
  transcribing: "Transcribing…",
  voiceFailed: "Couldn't use the microphone.",
  commands: "Commands",
  mentions: "Mentions",
  fileNotAccepted: "{name} can't be attached here.",
  fileTooLarge: "{name} is too large to attach.",
};

export interface AgentChatProps extends Omit<UseAgentOptions, "listThreads" | "composer"> {
  /** The agent's name, as in `agents/<name>`. */
  agent: AgentName;
  /** Header text. Defaults to `labels.title`. */
  title?: ReactNode;
  /** Prompts shown on an empty chat; clicking one sends it. */
  suggestions?: readonly string[];
  /** Show past chats (needs a store). Default true. */
  history?: boolean;
  /** Replace any of the built-in texts, e.g. to translate them. */
  labels?: Partial<AgentLabels>;
  /** Render a tool call your own way. Return `undefined` to use the built-in card. */
  renderTool?: (part: AgentToolPart, actions: ToolActions) => ReactNode | undefined;
  /** Render reply text your own way. Defaults to Streamdown, which handles Markdown that is still streaming. */
  renderText?: (text: string) => ReactNode;
  /** `"system"` follows the OS and a `dark`/`light` class or `data-theme` on a parent. */
  theme?: AgentTheme;
  className?: string;
  /** Shows a close button in the header. The layouts set it. */
  onClose?: () => void;
  /** Focus target for the message box. */
  inputRef?: Ref<HTMLTextAreaElement>;
  /** Show the attach button. Default true; the agent's `attachments` setting decides what it takes. */
  attachments?: boolean;
  /** Show the mic. Default true; it uses the agent's transcription model, or the browser's dictation. */
  voice?: boolean;
  /**
   * Handle a / command in the browser, e.g. open a page. Return `true` to stop it being sent. Runs
   * for any command typed; the agent's own `commands` are sent to the server.
   */
  onCommand?: (name: string, args: string) => boolean | void;
}

export interface ToolActions {
  approve: (approvalId: string, reason?: string) => void;
  deny: (approvalId: string, reason?: string) => void;
}

/**
 * Injects Loom's stylesheet once: the layouts, plus Streamdown's Tailwind classes compiled and
 * scoped to the chat. React 19 hoists it into <head> and removes duplicates.
 */
export function LoomStyles() {
  return (
    <style href="useloom-ui" precedence="default">
      {CSS + STREAMDOWN_CSS}
    </style>
  );
}

/** A complete chat with one agent: messages, tool calls, approvals, past chats and a message box. */
export function AgentChat({
  agent,
  title,
  suggestions,
  history = true,
  labels: customLabels,
  renderTool,
  renderText,
  theme = "system",
  className,
  onClose,
  inputRef,
  attachments = true,
  voice = true,
  onCommand,
  ...options
}: AgentChatProps) {
  const labels = { ...defaultLabels, ...customLabels };
  const chat = useAgent(agent, { ...options, listThreads: history, composer: true });
  // Streamdown's overlays (link check, fullscreen tables) open in here, inside Loom's styles.
  const portal = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<"chat" | "history">("chat");
  const busy = chat.status === "submitted" || chat.status === "streaming";
  const waiting = chat.pendingApprovals.length > 0;

  // A suggestion behaves like typing it: "/name args" runs the agent's command.
  const sendSuggestion = (text: string) => {
    const parsed = /^\/([\w-]+)(?:\s+([\s\S]*))?$/.exec(text);
    const name = parsed?.[1];
    if (name && onCommand?.(name, parsed[2]?.trim() ?? "") === true) return;
    const command = name && chat.composer?.commands.some((c) => c.name === name) ? { name, args: parsed[2]?.trim() ?? "" } : undefined;
    void chat.send({ text, command });
  };

  return (
    <div className={cx("loom-root loom-chat", className)} data-theme={theme}>
      <LoomStyles />
      <header className="loom-header">
        {view === "history" ? (
          <IconButton label={labels.back} onClick={() => setView("chat")}>
            <BackIcon />
          </IconButton>
        ) : null}
        <div className="loom-title">{view === "history" ? labels.history : (title ?? labels.title)}</div>
        {history && view === "chat" ? (
          <IconButton label={labels.history} onClick={() => setView("history")}>
            <HistoryIcon />
          </IconButton>
        ) : null}
        <IconButton
          label={labels.newChat}
          onClick={() => {
            chat.newThread();
            setView("chat");
          }}
        >
          <PlusIcon />
        </IconButton>
        {onClose ? (
          <IconButton label={labels.close} onClick={onClose}>
            <CloseIcon />
          </IconButton>
        ) : null}
      </header>

      {view === "history" ? (
        <ThreadList
          threads={chat.threads}
          current={chat.threadId}
          labels={labels}
          onOpen={(id) => {
            chat.openThread(id);
            setView("chat");
          }}
          onDelete={(id) => void chat.deleteThread(id)}
        />
      ) : (
        <>
          <Messages
            messages={chat.messages}
            labels={labels}
            busy={chat.status === "submitted"}
            streaming={chat.status === "streaming"}
            renderTool={renderTool}
            renderText={renderText}
            portal={portal}
            actions={{ approve: chat.approve, deny: chat.deny }}
            empty={
              chat.isLoadingHistory ? (
                <div className="loom-empty">{labels.loading}</div>
              ) : (
                <div className="loom-empty">
                  <div>{labels.empty}</div>
                  {suggestions?.length ? (
                    <div className="loom-suggestions">
                      {suggestions.map((s) => (
                        <button key={s} type="button" className="loom-suggestion" onClick={() => sendSuggestion(s)}>
                          {s}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              )
            }
            footer={
              chat.error ? (
                <div className="loom-error" role="alert">
                  <span>{labels.error}</span>
                  <button type="button" className="loom-button" onClick={() => void chat.regenerate()}>
                    {labels.retry}
                  </button>
                </div>
              ) : null
            }
          />
          <Composer
            labels={labels}
            config={chat.composer}
            busy={busy}
            disabled={waiting}
            attachments={attachments}
            voice={voice}
            inputRef={inputRef}
            onSend={(message) => void chat.send(message)}
            onStop={() => void chat.stop()}
            onNewChat={() => chat.newThread()}
            onCommand={onCommand}
            searchMentions={chat.searchMentions}
            transcribe={chat.transcribe}
          />
        </>
      )}
      <div ref={portal} className="loom-markdown loom-portal" />
    </div>
  );
}

function Messages({
  messages,
  labels,
  busy,
  streaming,
  renderTool,
  renderText,
  portal,
  actions,
  empty,
  footer,
}: {
  messages: LoomUIMessage[];
  labels: AgentLabels;
  busy: boolean;
  streaming: boolean;
  renderTool?: AgentChatProps["renderTool"];
  renderText?: AgentChatProps["renderText"];
  portal: { current: HTMLDivElement | null };
  actions: ToolActions;
  empty: ReactNode;
  footer: ReactNode;
}) {
  const list = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  // Follow new content while the reader is at the bottom; leave them be once they scroll up.
  useEffect(() => {
    const el = list.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages, busy, footer]);

  return (
    <div
      ref={list}
      className="loom-messages"
      role="log"
      aria-live="polite"
      onScroll={(e) => {
        const el = e.currentTarget;
        stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
      }}
    >
      {messages.length === 0 ? empty : null}
      {messages.map((message, m) => (
        <div key={message.id} className="loom-message" data-role={message.role}>
          {message.parts.map((part, i) => {
            if (part.type === "text") {
              if (message.role === "user") return <span key={i}>{part.text}</span>;
              const live = streaming && m === messages.length - 1;
              return (
                <div key={i}>
                  {renderText ? (
                    renderText(part.text)
                  ) : (
                    <Streamdown className="loom-markdown" isAnimating={live} portal={() => portal.current}>
                      {part.text}
                    </Streamdown>
                  )}
                </div>
              );
            }
            if (part.type === "file") {
              return part.mediaType.startsWith("image/") ? (
                <img key={i} className="loom-file-image" src={part.url} alt={part.filename ?? ""} />
              ) : (
                <span key={i} className="loom-file">
                  {part.filename ?? part.mediaType}
                </span>
              );
            }
            if (isToolUIPart(part)) {
              // Loading a toolset is the agent's housekeeping, not something to show.
              if (getToolName(part) === LOAD_TOOLS) return null;
              return <div key={part.toolCallId}>{renderTool?.(part, actions) ?? <ToolCard part={part} labels={labels} actions={actions} />}</div>;
            }
            return null;
          })}
        </div>
      ))}
      {busy ? (
        <div className="loom-typing" aria-label={labels.running}>
          <span />
          <span />
          <span />
        </div>
      ) : null}
      {footer}
    </div>
  );
}

function ToolCard({ part, labels, actions }: { part: AgentToolPart; labels: AgentLabels; actions: ToolActions }) {
  const asking = part.state === "approval-requested" && !part.approval.isAutomatic;
  const state: Record<AgentToolPart["state"], string> = {
    "input-streaming": labels.running,
    "input-available": labels.running,
    "approval-requested": asking ? labels.approvalNeeded : labels.running,
    "approval-responded": part.state === "approval-responded" && !part.approval.approved ? labels.denied : labels.running,
    "output-available": labels.done,
    "output-error": labels.failed,
    "output-denied": labels.denied,
  };
  return (
    <div className="loom-tool" data-state={part.state}>
      <details open={asking}>
        <summary>
          <ToolIcon />
          <span className="loom-tool-name">{humanize(getToolName(part))}</span>
          {asking ? null : <span className="loom-tool-state">{state[part.state]}</span>}
        </summary>
        {part.input !== undefined ? <pre>{json(part.input)}</pre> : null}
        {part.state === "output-available" ? <pre>{json(part.output)}</pre> : null}
        {part.state === "output-error" ? <pre>{part.errorText}</pre> : null}
      </details>
      {asking ? (
        <div className="loom-approval">
          <span className="loom-approval-text">{labels.approvalNeeded}</span>
          <button type="button" className="loom-button" data-variant="primary" onClick={() => actions.approve(part.approval.id)}>
            {labels.approve}
          </button>
          <button type="button" className="loom-button" onClick={() => actions.deny(part.approval.id)}>
            {labels.deny}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function ThreadList({
  threads,
  current,
  labels,
  onOpen,
  onDelete,
}: {
  threads: { id: string; title: string }[];
  current: string;
  labels: AgentLabels;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  if (threads.length === 0) return <div className="loom-empty">{labels.noThreads}</div>;
  return (
    <ul className="loom-threads">
      {threads.map((t) => (
        <li key={t.id} className="loom-thread" aria-current={t.id === current}>
          <button type="button" className="loom-thread-open" onClick={() => onOpen(t.id)}>
            {t.title || labels.untitled}
          </button>
          <IconButton label={`${labels.deleteThread}: ${t.title || labels.untitled}`} onClick={() => onDelete(t.id)}>
            <TrashIcon />
          </IconButton>
        </li>
      ))}
    </ul>
  );
}

export function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="loom-icon-button" aria-label={label} title={label} onClick={onClick}>
      {children}
    </button>
  );
}

export function cx(...names: (string | false | undefined)[]) {
  return names.filter(Boolean).join(" ");
}

/** "lookupOrder" and "lookup_order" both read "Lookup order". */
function humanize(name: string) {
  const words = name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function json(value: unknown) {
  return typeof value === "string" ? value : JSON.stringify(value, null, 2);
}

function Icon({ children, size = 16 }: { children: ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

/**
 * Loom's default agent mark: a terminal prompt. Replace it with any icon through the `icon` prop
 * on a panel, widget or trigger (Lucide, Material Symbols, your own SVG).
 */
export const AgentIcon = ({ size = 22 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="3" />
    <path d="m7.5 9.5 3 2.5-3 2.5" />
    <path d="M13 15h3.5" />
  </svg>
);
export const CloseIcon = ({ size = 16 }: { size?: number }) => (
  <Icon size={size}>
    <path d="M18 6 6 18M6 6l12 12" />
  </Icon>
);
const PlusIcon = () => (
  <Icon>
    <path d="M12 5v14M5 12h14" />
  </Icon>
);
const HistoryIcon = () => (
  <Icon>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5M12 7v5l3 2" />
  </Icon>
);
const BackIcon = () => (
  <Icon>
    <path d="m15 18-6-6 6-6" />
  </Icon>
);
const TrashIcon = () => (
  <Icon size={14}>
    <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" />
  </Icon>
);
const ToolIcon = () => (
  <Icon size={14}>
    <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4Z" />
  </Icon>
);
