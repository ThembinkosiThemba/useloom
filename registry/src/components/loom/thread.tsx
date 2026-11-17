"use client";

import { SquarePen, X } from "lucide-react";
import type { ReactNode, Ref } from "react";

import { LoomComposer, type LoomComposerProps } from "@/components/loom/composer";
import { LoomMessageList } from "@/components/loom/message-list";
import { LoomActivityLine, LoomEmptyState, LoomErrorNotice, type LoomEmptyStateProps } from "@/components/loom/status";
import { LoomProvider, useLoom, type LoomLabels, type LoomToolRenderer } from "@/lib/loom/context";
import type { LoomChat } from "@/lib/loom/types";
import { cx } from "@/lib/loom/utils";

export interface LoomThreadProps {
  /** The conversation: `useLoomEve(...)`, or any `LoomChat`. */
  readonly chat: LoomChat;
  /** Header title. `false` hides the header. Defaults to `labels.title`. */
  readonly title?: ReactNode | false;
  /** Extra header controls, before the built-in ones. */
  readonly actions?: ReactNode;
  /** Shows a close button in the header. The panel and widget set it. */
  readonly onClose?: () => void;
  /** The greeting and starter prompts on an empty conversation. */
  readonly empty?: Omit<LoomEmptyStateProps, "onSuggestion">;
  /** Custom renderers by tool name. */
  readonly tools?: Readonly<Record<string, LoomToolRenderer>>;
  readonly labels?: Partial<LoomLabels>;
  /** Passed to the composer: `accept`, `maxFileSize`, `placeholder`. */
  readonly composer?: Pick<LoomComposerProps, "accept" | "maxFileSize" | "placeholder" | "autoFocus">;
  readonly inputRef?: Ref<HTMLTextAreaElement>;
  readonly className?: string;
}

/** A whole conversation with an agent: header, messages, live activity and the message box. */
export function LoomThread({ chat, labels, tools, ...props }: LoomThreadProps) {
  return (
    <LoomProvider labels={labels} tools={tools} respond={chat.respond}>
      <ThreadBody chat={chat} {...props} />
    </LoomProvider>
  );
}

function ThreadBody({ chat, title, actions, onClose, empty, composer, inputRef, className }: Omit<LoomThreadProps, "labels" | "tools">) {
  const { labels } = useLoom();
  const started = chat.messages.length > 0;

  return (
    <div data-slot="loom-thread" className={cx("flex h-full min-h-0 flex-col bg-loom-bg text-loom-fg", className)}>
      {title === false ? null : (
        <header className="flex h-12 shrink-0 items-center gap-1 border-b border-loom-border px-3">
          <h2 className="min-w-0 flex-1 truncate pl-1 text-sm font-semibold">{title ?? labels.title}</h2>
          {actions}
          <HeaderButton label={labels.newSession} onClick={chat.newSession} disabled={!started}>
            <SquarePen aria-hidden className="size-4" />
          </HeaderButton>
          {onClose ? (
            <HeaderButton label={labels.close} onClick={onClose}>
              <X aria-hidden className="size-4" />
            </HeaderButton>
          ) : null}
        </header>
      )}
      <LoomMessageList
        messages={chat.messages}
        empty={<LoomEmptyState {...empty} onSuggestion={(text) => void chat.send(text)} />}
        footer={
          <>
            <LoomActivityLine activity={chat.activity} status={chat.status} />
            <LoomErrorNotice error={chat.error} onRetry={chat.newSession} />
          </>
        }
      />
      <div className="shrink-0 px-3 pb-3">
        <LoomComposer chat={chat} inputRef={inputRef} {...composer} />
      </div>
    </div>
  );
}

function HeaderButton({ label, onClick, disabled, children }: { readonly label: string; readonly onClick: () => void; readonly disabled?: boolean; readonly children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="inline-grid size-8 place-items-center rounded-loom-sm text-loom-muted transition-colors duration-150 ease-loom hover:bg-loom-subtle hover:text-loom-fg focus-visible:outline-2 focus-visible:outline-loom-ring disabled:pointer-events-none disabled:opacity-40"
    >
      {children}
    </button>
  );
}
