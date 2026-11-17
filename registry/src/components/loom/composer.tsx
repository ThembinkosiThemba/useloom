"use client";

import { ArrowUp, FileText, Paperclip, Square, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from "react";

import { useLoom } from "@/lib/loom/context";
import type { LoomChat, LoomMessageInput } from "@/lib/loom/types";
import { cx } from "@/lib/loom/utils";

interface Attachment {
  readonly id: string;
  readonly file: File;
  /** Object URL for image previews. */
  readonly preview?: string;
}

export interface LoomComposerProps {
  readonly chat: Pick<LoomChat, "status" | "canCancel" | "send" | "cancel">;
  /** File types the attach button offers, as for `<input accept>`. `false` hides it. Default: any. */
  readonly accept?: string | false;
  /** Largest file it takes, in bytes. Default 10 MB. */
  readonly maxFileSize?: number;
  readonly placeholder?: string;
  readonly autoFocus?: boolean;
  readonly inputRef?: Ref<HTMLTextAreaElement>;
  readonly className?: string;
}

/**
 * The message box. Enter sends, Shift+Enter starts a new line, and ↑ in an empty box brings back
 * the last message. While the agent works, a new message waits its turn and Stop cancels the turn.
 */
export function LoomComposer({ chat, accept = "", maxFileSize = 10 * 1024 * 1024, placeholder, autoFocus, inputRef, className }: LoomComposerProps) {
  const { labels } = useLoom();
  const box = useRef<HTMLTextAreaElement | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [files, setFiles] = useState<readonly Attachment[]>([]);
  const [sent, setSent] = useState<readonly string[]>([]);
  const busy = chat.status === "busy";
  const resuming = chat.status === "resuming";
  const canSend = !resuming && (text.trim().length > 0 || files.length > 0);

  // Grow with the text, up to a cap, then scroll.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [text]);

  // Previews are object URLs: release each when it's removed or sent, and the rest on unmount.
  const attached = useRef(files);
  attached.current = files;
  useEffect(() => () => attached.current.forEach(release), []);

  const add = (list: FileList | null) => {
    if (!list) return;
    const next = Array.from(list)
      .filter((file) => file.size <= maxFileSize)
      .map((file) => ({
        id: `${file.name}-${file.size}-${file.lastModified}`,
        file,
        preview: file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined,
      }));
    setFiles((current) => [...current, ...next.filter((n) => !current.some((c) => c.id === n.id))]);
  };

  const submit = async () => {
    if (!canSend) return;
    const message = text.trim();
    const parts = await Promise.all(
      files.map(async ({ file }) => ({ type: "file" as const, mediaType: file.type || "application/octet-stream", filename: file.name, data: await readAsDataUrl(file) })),
    );
    const input: LoomMessageInput = parts.length > 0 ? [...(message ? [{ type: "text" as const, text: message }] : []), ...parts] : message;
    setText("");
    files.forEach(release);
    setFiles([]);
    if (message) setSent((history) => [...history.slice(-49), message]);
    await chat.send(input, busy ? { turnPolicy: "queue" } : undefined);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit();
    } else if (event.key === "ArrowUp" && text === "" && sent.length > 0) {
      event.preventDefault();
      setText(sent.at(-1) ?? "");
    }
  };

  return (
    <form
      data-slot="loom-composer"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      onDragOver={(event) => accept !== false && event.preventDefault()}
      onDrop={(event) => {
        if (accept === false) return;
        event.preventDefault();
        add(event.dataTransfer.files);
      }}
      className={cx(
        "mx-auto flex w-full max-w-3xl flex-col gap-2 rounded-loom border border-loom-border bg-loom-surface p-2 shadow-loom",
        "transition-[border-color,box-shadow] duration-150 ease-loom focus-within:border-loom-accent/50 focus-within:ring-3 focus-within:ring-loom-ring/15",
        className,
      )}
    >
      {files.length > 0 ? (
        <ul className="flex flex-wrap gap-2 px-1 pt-1">
          {files.map((attachment) => (
            <li key={attachment.id} className="flex h-9 items-center gap-2 rounded-loom-sm border border-loom-border bg-loom-subtle pr-1 pl-1.5 text-xs">
              {attachment.preview ? (
                <img src={attachment.preview} alt="" className="size-6 rounded-[0.3rem] object-cover" />
              ) : (
                <FileText aria-hidden className="size-4 text-loom-muted" />
              )}
              <span className="max-w-40 truncate text-loom-fg">{attachment.file.name}</span>
              <button
                type="button"
                aria-label={`${labels.removeAttachment} ${attachment.file.name}`}
                onClick={() => {
                  release(attachment);
                  setFiles((current) => current.filter((f) => f.id !== attachment.id));
                }}
                className="inline-grid size-6 place-items-center rounded-[0.3rem] text-loom-muted hover:bg-loom-border/60 hover:text-loom-fg focus-visible:outline-2 focus-visible:outline-loom-ring"
              >
                <X aria-hidden className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <textarea
        ref={(el) => {
          box.current = el;
          if (typeof inputRef === "function") inputRef(el);
          else if (inputRef) inputRef.current = el;
        }}
        value={text}
        rows={1}
        autoFocus={autoFocus}
        disabled={resuming}
        placeholder={placeholder ?? labels.placeholder}
        aria-label={placeholder ?? labels.placeholder}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
        onPaste={(event) => accept !== false && event.clipboardData.files.length > 0 && add(event.clipboardData.files)}
        className="max-h-[200px] min-h-10 w-full resize-none bg-transparent px-2 py-1.5 text-[0.9375rem] leading-relaxed text-loom-fg outline-none placeholder:text-loom-muted disabled:opacity-60"
      />
      <div className="flex items-center gap-1">
        {accept !== false ? (
          <>
            <input ref={picker} type="file" multiple accept={accept || undefined} hidden onChange={(event) => (add(event.target.files), (event.target.value = ""))} />
            <IconButton label={labels.attach} onClick={() => picker.current?.click()}>
              <Paperclip aria-hidden className="size-4" />
            </IconButton>
          </>
        ) : null}
        <span className="flex-1 truncate px-1 text-xs text-loom-muted">{busy && canSend ? labels.queued : null}</span>
        {chat.canCancel && !canSend ? (
          <button type="button" aria-label={labels.stop} title={labels.stop} onClick={() => void chat.cancel()} className={roundButton("stop")}>
            <Square aria-hidden className="size-3 fill-current" />
          </button>
        ) : (
          <button type="submit" aria-label={labels.send} title={labels.send} disabled={!canSend} className={roundButton("send")}>
            <ArrowUp aria-hidden className="size-4" />
          </button>
        )}
      </div>
    </form>
  );
}

function release(attachment: Attachment) {
  if (attachment.preview) URL.revokeObjectURL(attachment.preview);
}

function IconButton({ label, onClick, children }: { readonly label: string; readonly onClick: () => void; readonly children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="inline-grid size-8 place-items-center rounded-loom-sm text-loom-muted transition-colors duration-150 ease-loom hover:bg-loom-subtle hover:text-loom-fg focus-visible:outline-2 focus-visible:outline-loom-ring"
    >
      {children}
    </button>
  );
}

function roundButton(kind: "send" | "stop"): string {
  return cx(
    "inline-grid size-8 place-items-center rounded-full transition-[background-color,opacity,scale] duration-150 ease-loom active:scale-95",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-loom-ring disabled:opacity-35",
    kind === "send" ? "bg-loom-accent text-loom-accent-fg hover:bg-loom-accent/90" : "bg-loom-fg text-loom-bg hover:bg-loom-fg/85",
  );
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
