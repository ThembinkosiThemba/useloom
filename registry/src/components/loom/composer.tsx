"use client";

import {
  TriggerMenu,
  TriggerMenuContent,
  TriggerMenuEmpty,
  TriggerMenuHint,
  TriggerMenuItem,
  TriggerMenuList,
  TriggerMenuStatus,
  textFieldAdapter,
  type TextEditorAdapter,
  type TriggerDefinition,
  type TriggerMenuDataItem,
  type TriggerMenuSelectDetails,
} from "@ui-sdk/react/trigger-menu";
import { ArrowUp, FileText, Mic, Paperclip, Square, X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from "react";

import { useLoom } from "@/lib/loom/context";
import type { LoomChat, LoomClientContext, LoomCommand, LoomMention, LoomMessageInput } from "@/lib/loom/types";
import { cx, optionClass, popupClass } from "@/lib/loom/utils";

interface Attachment {
  readonly id: string;
  readonly file: File;
  /** Object URL for image previews. */
  readonly preview?: string;
}

/** Finds what `@` can mention for what the person has typed so far. */
export type LoomMentionSearch = (query: string, options: { readonly signal: AbortSignal }) => readonly LoomMention[] | Promise<readonly LoomMention[]>;

/** Speech-to-text of your own: gets the recording, returns its text. */
export type LoomTranscribe = (audio: Blob) => Promise<string>;

/** Creates a controller to fill or focus a `LoomComposer` from elsewhere, e.g. a command palette. */
export function createLoomComposerController() {
  let target: { setText: (text: string) => void; focus: () => void } | undefined;
  return {
    /** Replaces the message being written, and puts the caret at its end. */
    setText: (text: string) => target?.setText(text),
    focus: () => target?.focus(),
    /** Called by the composer it's passed to. */
    connect(next: NonNullable<typeof target>) {
      target = next;
      return () => {
        if (target === next) target = undefined;
      };
    },
  };
}

export type LoomComposerController = ReturnType<typeof createLoomComposerController>;

export interface LoomComposerProps {
  readonly chat: Pick<LoomChat, "status" | "canCancel" | "send" | "cancel">;
  /** File types the attach button offers, as for `<input accept>`. `false` hides it. Default: any. */
  readonly accept?: string | false;
  /** Largest file it takes, in bytes. Default 10 MB. */
  readonly maxFileSize?: number;
  /** Slash commands, listed when the message starts with `/`. */
  readonly commands?: readonly LoomCommand[];
  /** Turns on `@` mentions: finds people, files or records for what's typed after the `@`. */
  readonly searchMentions?: LoomMentionSearch;
  /**
   * Dictation. `true` uses the browser's speech recognition where it has one; `{ transcribe }`
   * records audio for your own speech-to-text instead. `false` hides it. Default `true`.
   */
  readonly voice?: boolean | { readonly transcribe: LoomTranscribe };
  readonly placeholder?: string;
  readonly autoFocus?: boolean;
  readonly inputRef?: Ref<HTMLTextAreaElement>;
  readonly controller?: LoomComposerController;
  readonly className?: string;
}

/**
 * The message box. Enter sends, Shift+Enter starts a new line, and ↑ in an empty box brings back
 * the last message. While the agent works, a new message waits its turn and Stop cancels the turn.
 *
 * Mentions and slash commands are sent with the message as `clientContext`, so the agent sees what
 * was picked for this turn: `{ command?: { name, arguments }, mentions?: [{ id, label }] }`.
 */
export function LoomComposer({
  chat,
  accept = "",
  maxFileSize = 10 * 1024 * 1024,
  commands,
  searchMentions,
  voice = true,
  placeholder,
  autoFocus,
  inputRef,
  controller,
  className,
}: LoomComposerProps) {
  const { labels } = useLoom();
  const box = useRef<HTMLTextAreaElement | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [editor, setEditor] = useState<TextEditorAdapter>();
  const [text, setText] = useState("");
  const [files, setFiles] = useState<readonly Attachment[]>([]);
  const [sent, setSent] = useState<readonly string[]>([]);
  const busy = chat.status === "busy";
  const resuming = chat.status === "resuming";
  const canSend = !resuming && (text.trim().length > 0 || files.length > 0);

  // What was picked from the menus, by the text it inserted; only what's still in the message is sent.
  const picked = useRef<{ mentions: Map<string, LoomMention>; args: Map<string, Record<string, string>> }>({ mentions: new Map(), args: new Map() });
  const found = useRef(new Map<string, LoomMention>());

  const dictation = useDictation({
    transcribe: typeof voice === "object" ? voice.transcribe : undefined,
    onText: (spoken) => setText((current) => (current && !/\s$/.test(current) ? `${current} ${spoken}` : current + spoken)),
  });

  // Grow with the text, up to a cap, then scroll.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [text]);

  useEffect(
    () =>
      controller?.connect({
        setText: (next) => {
          setText(next);
          requestAnimationFrame(() => {
            box.current?.focus();
            box.current?.setSelectionRange(next.length, next.length);
          });
        },
        focus: () => box.current?.focus(),
      }),
    [controller],
  );

  // Previews are object URLs: release each when it's removed or sent, and the rest on unmount.
  const attached = useRef(files);
  attached.current = files;
  useEffect(() => () => attached.current.forEach(release), []);

  const triggers = useMemo(() => {
    const list: TriggerDefinition[] = [];
    if (commands?.length) {
      list.push({
        char: "/",
        boundary: "start",
        type: "command",
        items: commands.map((command) => ({
          value: command.name,
          label: command.name,
          keywords: command.description ? [command.description] : undefined,
          arguments: command.arguments?.map((arg) => ({
            name: arg.name,
            hint: arg.hint ?? `<${arg.name}>`,
            required: arg.required,
            items: arg.options ? [...arg.options] : undefined,
          })),
        })),
      });
    }
    if (searchMentions) {
      list.push({
        char: "@",
        spaces: 2,
        items: async (query, { signal }) => {
          const results = await searchMentions(query, { signal });
          for (const mention of results) found.current.set(mention.id, mention);
          return results.map((mention) => ({ value: mention.id, label: mention.label }));
        },
        filter: false,
      });
    }
    return list;
  }, [commands, searchMentions]);

  const onSelect = (value: string, details: TriggerMenuSelectDetails) => {
    if (details.trigger === "@") {
      const mention = found.current.get(value);
      if (mention) picked.current.mentions.set(mention.id, mention);
      return;
    }
    const command = commands?.find((c) => c.name === value);
    if (command?.run) {
      details.preventDefault();
      details.insert("");
      void command.run(details.arguments);
    } else if (command) {
      picked.current.args.set(command.name, details.arguments);
    }
  };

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
    dictation.stop();
    const message = text.trim();
    const parts = await Promise.all(
      files.map(async ({ file }) => ({ type: "file" as const, mediaType: file.type || "application/octet-stream", filename: file.name, data: await readAsDataUrl(file) })),
    );
    const input: LoomMessageInput = parts.length > 0 ? [...(message ? [{ type: "text" as const, text: message }] : []), ...parts] : message;
    const clientContext = contextFor(message, commands, picked.current);
    setText("");
    files.forEach(release);
    setFiles([]);
    picked.current = { mentions: new Map(), args: new Map() };
    if (message) setSent((history) => [...history.slice(-49), message]);
    const options = { ...(busy ? { turnPolicy: "queue" as const } : {}), ...(clientContext ? { clientContext } : {}) };
    await chat.send(input, Object.keys(options).length > 0 ? options : undefined);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // The suggestions menu already used this key, e.g. Enter to choose an item.
    if (event.defaultPrevented) return;
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit();
    } else if (event.key === "ArrowUp" && text === "" && sent.length > 0) {
      event.preventDefault();
      setText(sent.at(-1) ?? "");
    }
  };

  const field = (
    <textarea
      ref={(el) => {
        box.current = el;
        if (el && triggers.length > 0 && editor?.element !== el) setEditor(textFieldAdapter(el));
        if (typeof inputRef === "function") inputRef(el);
        else if (inputRef) inputRef.current = el;
      }}
      value={text}
      rows={1}
      autoFocus={autoFocus}
      disabled={resuming}
      placeholder={dictation.state === "listening" ? `${labels.dictate}…` : (placeholder ?? labels.placeholder)}
      aria-label={placeholder ?? labels.placeholder}
      onChange={(event) => setText(event.target.value)}
      onKeyDown={onKeyDown}
      onPaste={(event) => accept !== false && event.clipboardData.files.length > 0 && add(event.clipboardData.files)}
      className="max-h-[200px] min-h-10 w-full resize-none bg-transparent px-2 py-1.5 text-[0.9375rem] leading-relaxed text-loom-fg outline-none placeholder:text-loom-muted disabled:opacity-60"
    />
  );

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
        "relative mx-auto flex w-full max-w-3xl flex-col gap-1 rounded-loom border border-loom-border bg-loom-surface p-2",
        "transition-[border-color] duration-150 ease-loom focus-within:border-loom-fg/40",
        className,
      )}
    >
      {files.length > 0 ? (
        <ul className="flex flex-wrap gap-2 px-1 pt-1">
          {files.map((attachment) => (
            <li key={attachment.id} className="flex h-9 items-center gap-2 rounded-loom-sm bg-loom-subtle pr-1 pl-1.5 text-xs">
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
      {triggers.length > 0 ? (
        <TriggerMenu editor={editor} triggers={triggers} onSelect={onSelect}>
          {field}
          <TriggerMenuHint className="pointer-events-none text-loom-muted" />
          <span className="sr-only">
            <TriggerMenuStatus />
          </span>
          <Suggestions commands={commands} found={found.current} />
        </TriggerMenu>
      ) : (
        field
      )}
      <div className="flex items-center gap-1">
        {accept !== false ? (
          <>
            <input ref={picker} type="file" multiple accept={accept || undefined} hidden onChange={(event) => (add(event.target.files), (event.target.value = ""))} />
            <IconButton label={labels.attach} onClick={() => picker.current?.click()}>
              <Paperclip aria-hidden className="size-4" />
            </IconButton>
          </>
        ) : null}
        {voice !== false && dictation.supported ? (
          <IconButton
            label={dictation.state === "transcribing" ? labels.transcribing : dictation.state === "listening" ? labels.stopDictating : labels.dictate}
            pressed={dictation.state === "listening"}
            disabled={resuming || dictation.state === "transcribing"}
            onClick={dictation.toggle}
          >
            <Mic aria-hidden className={cx("size-4", dictation.state !== "idle" && "animate-pulse text-loom-danger")} />
          </IconButton>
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

/** The `/` and `@` suggestions, anchored at the caret. */
function Suggestions({ commands, found }: { readonly commands?: readonly LoomCommand[]; readonly found: ReadonlyMap<string, LoomMention> }) {
  const { labels } = useLoom();
  return (
    <TriggerMenuContent side="top" sideOffset={8} collisionPadding={12} className={cx(popupClass, "w-72")}>
      {(state) => (
        <>
          {state.trigger === "/" ? <p className="px-2 pt-1 pb-1.5 text-xs text-loom-muted">{labels.commands}</p> : null}
          <TriggerMenuEmpty className="px-2 py-1.5 text-loom-muted">{state.status === "loading" ? labels.loading : labels.noMatches}</TriggerMenuEmpty>
          <TriggerMenuList className="flex flex-col aria-busy:opacity-60">
            {(state.items as TriggerMenuDataItem[]).map((item) => {
              const description = state.trigger === "/" ? commands?.find((c) => c.name === item.value)?.description : found.get(item.value)?.description;
              return (
                <TriggerMenuItem key={item.value} value={item.value} label={item.label} className={cx(optionClass, "flex-col items-start gap-0")}>
                  <span className={cx("truncate", state.trigger === "/" && "font-mono text-[0.8125rem]")}>
                    {state.trigger}
                    {item.label}
                  </span>
                  {description ? <span className="w-full truncate text-xs text-loom-muted">{description}</span> : null}
                </TriggerMenuItem>
              );
            })}
          </TriggerMenuList>
        </>
      )}
    </TriggerMenuContent>
  );
}

/** The turn's `clientContext`: the command the message starts with, and the mentions still in it. */
function contextFor(
  message: string,
  commands: readonly LoomCommand[] | undefined,
  picked: { readonly mentions: ReadonlyMap<string, LoomMention>; readonly args: ReadonlyMap<string, Record<string, string>> },
): LoomClientContext | undefined {
  const command = commands?.find((c) => message === `/${c.name}` || message.startsWith(`/${c.name} `));
  const mentions = [...picked.mentions.values()].filter((m) => message.includes(`@${m.label}`)).map(({ id, label }) => ({ id, label }));
  if (!command && mentions.length === 0) return undefined;
  return {
    ...(command ? { command: { name: command.name, arguments: picked.args.get(command.name) ?? {} } } : {}),
    ...(mentions.length > 0 ? { mentions } : {}),
  };
}

type DictationState = "idle" | "listening" | "transcribing";

/**
 * Speech to text into the box: the browser's speech recognition, or a recording handed to
 * `transcribe`. `supported` is false until mounted, and stays false where neither is available.
 */
function useDictation({ transcribe, onText }: { readonly transcribe?: LoomTranscribe; readonly onText: (text: string) => void }) {
  const [supported, setSupported] = useState(false);
  const [state, setState] = useState<DictationState>("idle");
  const stopper = useRef<(() => void) | undefined>(undefined);
  const deliver = useRef(onText);
  deliver.current = onText;

  useEffect(() => {
    setSupported(transcribe ? typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices : speechRecognition() !== undefined);
  }, [transcribe]);

  useEffect(() => () => stopper.current?.(), []);

  const start = async () => {
    if (transcribe) {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => chunks.push(event.data);
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        setState("transcribing");
        transcribe(new Blob(chunks, { type: recorder.mimeType }))
          .then((text) => text.trim() && deliver.current(text.trim()))
          .finally(() => setState("idle"));
      };
      recorder.start();
      stopper.current = () => recorder.state !== "inactive" && recorder.stop();
      setState("listening");
      return;
    }
    const Recognition = speechRecognition();
    if (!Recognition) return;
    const recognition = new Recognition();
    recognition.lang = document.documentElement.lang || navigator.language;
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result?.isFinal) deliver.current(result[0]?.transcript.trim() ?? "");
      }
    };
    recognition.onend = () => setState("idle");
    recognition.onerror = () => setState("idle");
    recognition.start();
    stopper.current = () => recognition.stop();
    setState("listening");
  };

  return {
    supported,
    state,
    toggle: () => {
      if (state === "listening") stopper.current?.();
      else if (state === "idle") void start().catch(() => setState("idle"));
    },
    stop: () => {
      if (state === "listening") stopper.current?.();
    },
  };
}

/** The parts of the Web Speech API dictation uses; not every TypeScript DOM lib has them. */
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { readonly resultIndex: number; readonly results: ArrayLike<ArrayLike<{ readonly transcript: string }> & { readonly isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start(): void;
  stop(): void;
}

function speechRecognition(): (new () => SpeechRecognitionLike) | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as Record<string, (new () => SpeechRecognitionLike) | undefined>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

function release(attachment: Attachment) {
  if (attachment.preview) URL.revokeObjectURL(attachment.preview);
}

function IconButton({
  label,
  onClick,
  pressed,
  disabled,
  children,
}: {
  readonly label: string;
  readonly onClick: () => void;
  readonly pressed?: boolean;
  readonly disabled?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="inline-grid size-8 place-items-center rounded-loom-sm text-loom-muted transition-colors duration-150 ease-loom hover:bg-loom-subtle hover:text-loom-fg focus-visible:outline-2 focus-visible:outline-loom-ring disabled:opacity-40 aria-pressed:bg-loom-subtle aria-pressed:text-loom-fg"
    >
      {children}
    </button>
  );
}

function roundButton(kind: "send" | "stop"): string {
  return cx(
    "inline-grid size-8 place-items-center rounded-full transition-[background-color,opacity,scale] duration-150 ease-loom active:scale-95",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-loom-ring disabled:opacity-35",
    kind === "send" ? "bg-loom-accent text-loom-accent-fg hover:opacity-85" : "bg-loom-subtle text-loom-fg hover:bg-loom-border/70",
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
