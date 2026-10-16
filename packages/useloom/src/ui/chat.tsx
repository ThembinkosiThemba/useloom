"use client";

import { getToolName, isToolUIPart, type DynamicToolUIPart, type ToolUIPart } from "ai";
import { Streamdown } from "streamdown";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import type { LoomUIMessage } from "../agent";
import { useAgent, type UseAgentOptions } from "../react";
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
};

export interface AgentChatProps extends Omit<UseAgentOptions, "listThreads"> {
  /** The agent's name, as in `agents/<name>`. */
  agent: string;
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
  ...options
}: AgentChatProps) {
  const labels = { ...defaultLabels, ...customLabels };
  const chat = useAgent(agent, { ...options, listThreads: history });
  // Streamdown's overlays (link check, fullscreen tables) open in here, inside Loom's styles.
  const portal = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<"chat" | "history">("chat");
  const busy = chat.status === "submitted" || chat.status === "streaming";
  const waiting = chat.pendingApprovals.length > 0;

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
                        <button key={s} type="button" className="loom-suggestion" onClick={() => void chat.sendMessage({ text: s })}>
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
            busy={busy}
            disabled={waiting}
            inputRef={inputRef}
            onSend={(text) => void chat.sendMessage({ text })}
            onStop={() => void chat.stop()}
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
            if (isToolUIPart(part)) {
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

function Composer({
  labels,
  busy,
  disabled,
  inputRef,
  onSend,
  onStop,
}: {
  labels: AgentLabels;
  busy: boolean;
  disabled: boolean;
  inputRef?: Ref<HTMLTextAreaElement>;
  onSend: (text: string) => void;
  onStop: () => void;
}) {
  const [text, setText] = useState("");
  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const value = text.trim();
    if (!value || busy || disabled) return;
    onSend(value);
    setText("");
  };
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
  };

  return (
    <form className="loom-composer" onSubmit={submit}>
      <textarea
        ref={inputRef}
        className="loom-input"
        rows={1}
        value={text}
        disabled={disabled}
        placeholder={disabled ? labels.pendingApproval : labels.placeholder}
        aria-label={labels.placeholder}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
      />
      {busy ? (
        <button type="button" className="loom-send" aria-label={labels.stop} onClick={onStop}>
          <StopIcon />
        </button>
      ) : (
        <button type="submit" className="loom-send" aria-label={labels.send} disabled={!text.trim() || disabled}>
          <SendIcon />
        </button>
      )}
    </form>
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

export const ChatIcon = ({ size = 22 }: { size?: number }) => (
  <Icon size={size}>
    <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
  </Icon>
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
const SendIcon = () => (
  <Icon>
    <path d="M12 19V5M5 12l7-7 7 7" />
  </Icon>
);
const StopIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
    <rect width="12" height="12" rx="2" fill="currentColor" />
  </svg>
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
