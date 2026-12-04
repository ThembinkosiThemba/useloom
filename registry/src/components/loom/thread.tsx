"use client";

import { SquarePen, SquareSlash, X } from "lucide-react";
import { useMemo, useState, type ReactNode, type Ref } from "react";

import { LoomCommandPalette, LoomCommandPaletteTrigger, createLoomCommandPaletteController } from "@/components/loom/command-palette";
import { LoomComposer, createLoomComposerController, type LoomComposerProps } from "@/components/loom/composer";
import { LoomMessageList } from "@/components/loom/message-list";
import { LoomActivityLine, LoomEmptyState, LoomErrorNotice, type LoomEmptyStateProps, type LoomErrorNoticeProps } from "@/components/loom/status";
import { LoomProvider, useLoom, type LoomLabels, type LoomMessageActions, type LoomToolRenderer } from "@/lib/loom/context";
import type { LoomChat } from "@/lib/loom/types";
import { cx } from "@/lib/loom/utils";

export interface LoomThreadProps {
  /** The conversation: `useLoomEve(...)`, or any `LoomChat`. */
  readonly chat: LoomChat;
  /** Header title, e.g. a `LoomAgentPicker`. `false` hides the header. Defaults to `labels.title`. */
  readonly title?: ReactNode | false;
  /** Extra header controls, before the built-in ones. */
  readonly actions?: ReactNode;
  /**
   * Your own header in place of Loom's. It receives Loom's controls (command palette, new
   * conversation, close) to place in it, so a custom header keeps them.
   */
  readonly header?: (parts: { readonly controls: ReactNode }) => ReactNode;
  /** Shows a close button in the header. The panel and widget set it. */
  readonly onClose?: () => void;
  /** The greeting and starter prompts on an empty conversation. */
  readonly empty?: Omit<LoomEmptyStateProps, "onSuggestion">;
  /** Custom renderers by tool name. */
  readonly tools?: Readonly<Record<string, LoomToolRenderer>>;
  /**
   * Retry, Edit and rating in each message's actions menu. Edit defaults to loading the message
   * into the composer; pass `edit: undefined` to hide it.
   */
  readonly messageActions?: LoomMessageActions;
  readonly labels?: Partial<LoomLabels>;
  /** Passed to the composer: attachments, slash commands, mentions, dictation, placeholder. */
  readonly composer?: Pick<LoomComposerProps, "accept" | "maxFileSize" | "commands" | "searchMentions" | "voice" | "placeholder" | "autoFocus">;
  /** Opens the command palette, like `"mod+k"`. It's offered in the header when there are commands. */
  readonly commandShortcut?: string;
  readonly inputRef?: Ref<HTMLTextAreaElement>;
  /** What people see when something fails. See `LoomErrorNotice`. */
  readonly formatError?: LoomErrorNoticeProps["formatError"];
  readonly className?: string;
}

/** A whole conversation with an agent: header, messages, live activity and the message box. */
export function LoomThread({ chat, labels, tools, messageActions, ...props }: LoomThreadProps) {
  const [composer] = useState(createLoomComposerController);
  const actions = useMemo<LoomMessageActions>(
    () => ({
      edit: (message) => composer.setText(message.parts.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("\n\n")),
      ...messageActions,
    }),
    [composer, messageActions],
  );
  return (
    <LoomProvider labels={labels} tools={tools} respond={chat.respond} messageActions={actions}>
      <ThreadBody chat={chat} composerController={composer} {...props} />
    </LoomProvider>
  );
}

function ThreadBody({
  chat,
  title,
  actions,
  header,
  onClose,
  empty,
  composer,
  composerController,
  commandShortcut,
  inputRef,
  formatError,
  className,
}: Omit<LoomThreadProps, "labels" | "tools" | "messageActions"> & { readonly composerController: ReturnType<typeof createLoomComposerController> }) {
  const { labels } = useLoom();
  const [palette] = useState(createLoomCommandPaletteController);
  const started = chat.messages.length > 0;
  const commands = composer?.commands ?? [];
  const controls = (
    <>
      {commands.length > 0 ? (
        <LoomCommandPaletteTrigger controller={palette} shortcut={commandShortcut} aria-label={labels.commands} title={labels.commands} className={headerButton}>
          <SquareSlash aria-hidden className="size-4" />
        </LoomCommandPaletteTrigger>
      ) : null}
      <HeaderButton label={labels.newSession} onClick={chat.newSession} disabled={!started}>
        <SquarePen aria-hidden className="size-4" />
      </HeaderButton>
      {onClose ? (
        <HeaderButton label={labels.close} onClick={onClose}>
          <X aria-hidden className="size-4" />
        </HeaderButton>
      ) : null}
    </>
  );

  return (
    <div data-slot="loom-thread" className={cx("flex h-full min-h-0 flex-col bg-loom-bg text-loom-fg", className)}>
      {header ? (
        header({ controls })
      ) : title === false ? null : (
        <header className="flex h-12 shrink-0 items-center gap-1 px-3">
          <div className="flex min-w-0 flex-1 items-center">
            {typeof title === "string" || title === undefined ? <h2 className="truncate pl-1 text-sm font-medium">{title ?? labels.title}</h2> : title}
          </div>
          {actions}
          {controls}
        </header>
      )}
      <LoomMessageList
        messages={chat.messages}
        empty={<LoomEmptyState {...empty} onSuggestion={(text) => void chat.send(text)} />}
        footer={
          <>
            <LoomActivityLine activity={chat.activity} status={chat.status} />
            <LoomErrorNotice error={chat.error} onRetry={chat.newSession} formatError={formatError} />
          </>
        }
      />
      <div className="shrink-0 px-3 pb-3">
        <LoomComposer chat={chat} inputRef={inputRef} controller={composerController} {...composer} />
      </div>
      {commands.length > 0 ? <LoomCommandPalette commands={commands} controller={palette} onPick={(command) => composerController.setText(`/${command.name} `)} /> : null}
    </div>
  );
}

const headerButton =
  "inline-grid size-8 place-items-center rounded-loom-sm text-loom-muted transition-colors duration-150 ease-loom hover:bg-loom-subtle hover:text-loom-fg focus-visible:outline-2 focus-visible:outline-loom-ring disabled:pointer-events-none disabled:opacity-40";

function HeaderButton({ label, onClick, disabled, children }: { readonly label: string; readonly onClick: () => void; readonly disabled?: boolean; readonly children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled} className={headerButton}>
      {children}
    </button>
  );
}
