"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
  type Ref,
} from "react";
import type { ComposerConfig, Mention } from "../composer";
import type { AgentMessageInput } from "../react";
import type { AgentLabels } from "./chat";

export interface ComposerProps {
  labels: AgentLabels;
  config: ComposerConfig | null;
  busy: boolean;
  disabled: boolean;
  /** Show the attach button (the agent must accept files too). */
  attachments: boolean;
  /** Show the mic (needs the agent's transcription model, or browser dictation). */
  voice: boolean;
  inputRef?: Ref<HTMLTextAreaElement>;
  onSend: (message: AgentMessageInput) => void;
  onStop: () => void;
  onNewChat: () => void;
  onCommand?: (name: string, args: string) => boolean | void;
  searchMentions: (query: string) => Promise<Mention[]>;
  transcribe: (audio: Blob) => Promise<string>;
}

type MenuItem =
  | { kind: "command"; name: string; description: string }
  | { kind: "mention"; mention: Mention };

type Trigger = { kind: "command" | "mention"; query: string; start: number; end: number };

const BUILT_IN_NEW = "new";

/** The message box: a rounded input with attach, voice and send, plus @ and / menus. */
export function Composer({
  labels,
  config,
  busy,
  disabled,
  attachments: showAttach,
  voice: showVoice,
  inputRef,
  onSend,
  onStop,
  onNewChat,
  onCommand,
  searchMentions,
  transcribe,
}: ComposerProps) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [mentions, setMentions] = useState<Mention[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [trigger, setTrigger] = useState<Trigger | null>(null);
  const [found, setFound] = useState<Mention[]>([]);
  const [active, setActive] = useState(0);
  const textarea = useRef<HTMLTextAreaElement | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const menuId = useId();

  const attach = config?.attachments && showAttach ? config.attachments : null;
  const voice = useVoice({
    enabled: showVoice,
    server: Boolean(config?.transcription),
    transcribe,
    onText: (spoken, base) => setText(base ? `${base} ${spoken}` : spoken),
    onError: () => setProblem(labels.voiceFailed),
  });

  // @ suggestions come from the agent; ask again as the query changes, keeping only the latest answer.
  useEffect(() => {
    if (trigger?.kind !== "mention") return setFound([]);
    let current = true;
    const timer = setTimeout(() => {
      void searchMentions(trigger.query).then((list) => current && setFound(list));
    }, 120);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [trigger?.kind, trigger?.query, searchMentions]);

  const items = useMemo<MenuItem[]>(() => {
    if (trigger?.kind === "command") {
      const all = [{ name: BUILT_IN_NEW, description: labels.newChat }, ...(config?.commands ?? [])];
      const q = trigger.query.toLowerCase();
      return all.filter((c) => c.name.toLowerCase().startsWith(q)).map((c) => ({ kind: "command", ...c }));
    }
    if (trigger?.kind === "mention") return found.map((mention) => ({ kind: "mention", mention }));
    return [];
  }, [trigger, found, config?.commands, labels.newChat]);
  const open = trigger !== null && items.length > 0;

  useEffect(() => setActive(0), [trigger?.kind, trigger?.query]);

  const setInput = (el: HTMLTextAreaElement | null) => {
    textarea.current = el;
    if (typeof inputRef === "function") inputRef(el);
    else if (inputRef) (inputRef as { current: HTMLTextAreaElement | null }).current = el;
  };

  /** Finds a / or @ being typed just before the caret. */
  const detect = (value: string, caret: number) => {
    const before = value.slice(0, caret);
    const command = /^\/([\w-]*)$/.exec(before);
    if (command) return setTrigger({ kind: "command", query: command[1], start: 0, end: caret });
    const mention = config?.mentions ? /(^|\s)@([^\s@]{0,40})$/.exec(before) : null;
    if (mention) return setTrigger({ kind: "mention", query: mention[2], start: caret - mention[2].length - 1, end: caret });
    setTrigger(null);
  };

  const replace = (start: number, end: number, insert: string) => {
    const next = text.slice(0, start) + insert + text.slice(end);
    setText(next);
    setTrigger(null);
    requestAnimationFrame(() => {
      const el = textarea.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(start + insert.length, start + insert.length);
    });
  };

  const choose = (item: MenuItem) => {
    if (!trigger) return;
    if (item.kind === "command") {
      if (item.name === BUILT_IN_NEW) {
        setText("");
        setTrigger(null);
        onNewChat();
        return;
      }
      replace(trigger.start, trigger.end, `/${item.name} `);
    } else {
      replace(trigger.start, trigger.end, `@${item.mention.label} `);
      setMentions((list) => [...list.filter((m) => m.id !== item.mention.id), item.mention]);
    }
  };

  const addFiles = (list: FileList | File[]) => {
    if (!attach) return;
    const accepted: File[] = [];
    for (const file of Array.from(list)) {
      if (!acceptsFile(attach.accept, file.type)) setProblem(labels.fileNotAccepted.replace("{name}", file.name));
      else if (file.size > attach.maxBytes) setProblem(labels.fileTooLarge.replace("{name}", file.name));
      else accepted.push(file);
    }
    if (accepted.length) {
      setProblem(null);
      setFiles((current) => [...current, ...accepted].slice(0, 10));
    }
  };

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (busy || disabled) return;
    const value = text.trim();
    if (!value && files.length === 0) return;

    const parsed = /^\/([\w-]+)(?:\s+([\s\S]*))?$/.exec(value);
    let command: AgentMessageInput["command"];
    if (parsed) {
      const [, name, args = ""] = parsed;
      if (name === BUILT_IN_NEW) {
        reset();
        onNewChat();
        return;
      }
      if (onCommand?.(name, args.trim()) === true) {
        reset();
        return;
      }
      if (config?.commands.some((c) => c.name === name)) command = { name, args: args.trim() };
    }
    onSend({
      text: value,
      files,
      mentions: mentions.filter((m) => value.includes(`@${m.label}`)),
      command,
    });
    reset();
  };

  const reset = () => {
    setText("");
    setFiles([]);
    setMentions([]);
    setTrigger(null);
    setProblem(null);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const step = e.key === "ArrowDown" ? 1 : -1;
        setActive((i) => (i + step + items.length) % items.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        choose(items[active]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setTrigger(null);
        return;
      }
    }
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
  };

  const onPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    if (attach && e.clipboardData.files.length) {
      e.preventDefault();
      addFiles(e.clipboardData.files);
    }
  };

  const onDrop = (e: DragEvent<HTMLFormElement>) => {
    if (!attach) return;
    e.preventDefault();
    setDragging(false);
    addFiles(e.dataTransfer.files);
  };

  const canSend = !disabled && (text.trim().length > 0 || files.length > 0);
  const placeholder = disabled
    ? labels.pendingApproval
    : voice.state === "listening"
      ? labels.listening
      : voice.state === "transcribing"
        ? labels.transcribing
        : labels.placeholder;

  return (
    <form
      className="loom-composer"
      onSubmit={submit}
      onDragOver={(e) => {
        if (!attach) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      {open ? (
        <ul className="loom-menu" id={menuId} role="listbox" aria-label={trigger?.kind === "command" ? labels.commands : labels.mentions}>
          {items.map((item, i) => (
            <li
              key={item.kind === "command" ? `c:${item.name}` : `m:${item.mention.id}`}
              id={`${menuId}-${i}`}
              role="option"
              aria-selected={i === active}
              className="loom-option"
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => {
                e.preventDefault(); // keep focus in the input
                choose(item);
              }}
            >
              <span className="loom-option-title">
                {item.kind === "command" ? `/${item.name}` : `@${item.mention.label}`}
                {item.kind === "mention" && item.mention.type ? <span className="loom-option-type">{item.mention.type}</span> : null}
              </span>
              {(item.kind === "command" ? item.description : item.mention.description) ? (
                <span className="loom-option-desc">{item.kind === "command" ? item.description : item.mention.description}</span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="loom-box" data-dragging={dragging || undefined} data-disabled={disabled || undefined}>
        {files.length ? (
          <div className="loom-attachments">
            {files.map((file, i) => (
              <AttachmentChip
                key={`${file.name}-${i}`}
                file={file}
                label={labels.removeAttachment}
                onRemove={() => setFiles((list) => list.filter((_, j) => j !== i))}
              />
            ))}
          </div>
        ) : null}
        <div className="loom-row">
          {attach ? (
            <>
              <button type="button" className="loom-round" aria-label={labels.attach} title={labels.attach} disabled={disabled} onClick={() => picker.current?.click()}>
                <PlusIcon />
              </button>
              <input
                ref={picker}
                type="file"
                multiple
                hidden
                accept={attach.accept.join(",")}
                onChange={(e) => {
                  if (e.target.files) addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </>
          ) : null}
          <textarea
            ref={setInput}
            className="loom-input"
            rows={1}
            value={text}
            disabled={disabled}
            placeholder={placeholder}
            aria-label={labels.placeholder}
            aria-autocomplete="list"
            aria-controls={open ? menuId : undefined}
            aria-activedescendant={open ? `${menuId}-${active}` : undefined}
            onChange={(e) => {
              setText(e.target.value);
              detect(e.target.value, e.target.selectionStart ?? e.target.value.length);
            }}
            onSelect={(e) => detect(e.currentTarget.value, e.currentTarget.selectionStart ?? 0)}
            onBlur={() => setTrigger(null)}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
          />
          {voice.supported ? (
            <button
              type="button"
              className="loom-round"
              data-active={voice.state !== "idle" || undefined}
              aria-label={voice.state === "idle" ? labels.voice : labels.stopVoice}
              title={voice.state === "idle" ? labels.voice : labels.stopVoice}
              aria-pressed={voice.state !== "idle"}
              disabled={disabled || voice.state === "transcribing"}
              onClick={() => (voice.state === "idle" ? voice.start(text.trim()) : voice.stop())}
            >
              <MicIcon />
            </button>
          ) : null}
          {busy ? (
            <button type="button" className="loom-send" aria-label={labels.stop} title={labels.stop} onClick={onStop}>
              <StopIcon />
            </button>
          ) : (
            <button type="submit" className="loom-send" aria-label={labels.send} title={labels.send} disabled={!canSend}>
              <SendIcon />
            </button>
          )}
        </div>
      </div>
      {problem ? (
        <div className="loom-composer-error" role="alert">
          {problem}
        </div>
      ) : null}
    </form>
  );
}

function AttachmentChip({ file, label, onRemove }: { file: File; label: string; onRemove: () => void }) {
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <div className="loom-chip">
      {preview ? <img src={preview} alt="" /> : <FileIcon />}
      <span className="loom-chip-name">{file.name}</span>
      <button type="button" className="loom-chip-remove" aria-label={`${label}: ${file.name}`} onClick={onRemove}>
        <CloseSmallIcon />
      </button>
    </div>
  );
}

type VoiceState = "idle" | "listening" | "transcribing";

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

/**
 * The mic. With the agent's transcription model it records and transcribes on the server (every
 * browser); otherwise it uses the browser's own dictation, and hides where there is none.
 */
function useVoice({
  enabled,
  server,
  transcribe,
  onText,
  onError,
}: {
  enabled: boolean;
  server: boolean;
  transcribe: (audio: Blob) => Promise<string>;
  onText: (spoken: string, base: string) => void;
  onError: () => void;
}) {
  const [state, setState] = useState<VoiceState>("idle");
  const [browser, setBrowser] = useState(false);
  const stopRef = useRef<() => void>(() => {});

  useEffect(() => {
    // Checked after mount: no window during server rendering.
    setBrowser(Boolean(speechRecognition()));
    return () => stopRef.current();
  }, []);

  const supported = enabled && (server ? typeof MediaRecorder !== "undefined" : browser);

  const start = async (base: string) => {
    if (server) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        const chunks: Blob[] = [];
        recorder.ondataavailable = (e) => chunks.push(e.data);
        recorder.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          setState("transcribing");
          try {
            const spoken = await transcribe(new Blob(chunks, { type: recorder.mimeType }));
            if (spoken.trim()) onText(spoken.trim(), base);
          } catch {
            onError();
          }
          setState("idle");
        };
        stopRef.current = () => recorder.state !== "inactive" && recorder.stop();
        recorder.start();
        setState("listening");
      } catch {
        onError();
        setState("idle");
      }
      return;
    }
    const Recognition = speechRecognition();
    if (!Recognition) return;
    const recognition = new Recognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = navigator.language;
    recognition.onresult = (e) => {
      const spoken = Array.from(e.results, (r) => r[0].transcript).join("").trim();
      onText(spoken, base);
    };
    recognition.onerror = () => {
      onError();
      setState("idle");
    };
    recognition.onend = () => setState("idle");
    stopRef.current = () => recognition.stop();
    recognition.start();
    setState("listening");
  };

  return { state, supported, start: (base: string) => void start(base), stop: () => stopRef.current() };
}

function speechRecognition(): (new () => SpeechRecognitionLike) | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition) as (new () => SpeechRecognitionLike) | undefined;
}

function acceptsFile(accept: string[], type: string) {
  const mediaType = (type || "application/octet-stream").toLowerCase();
  const [top] = mediaType.split("/");
  return accept.some((rule) => {
    const r = rule.toLowerCase();
    return r === mediaType || r === `${top}/*` || r === top || r === "*/*";
  });
}

const svg = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
const PlusIcon = () => (
  <svg {...svg}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);
const MicIcon = () => (
  <svg {...svg}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </svg>
);
const SendIcon = () => (
  <svg {...svg} strokeWidth={2.4}>
    <path d="M12 19V5M5 12l7-7 7 7" />
  </svg>
);
const StopIcon = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
    <rect width="12" height="12" rx="2.5" fill="currentColor" />
  </svg>
);
const FileIcon = () => (
  <svg {...svg} width={16} height={16}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5" />
  </svg>
);
const CloseSmallIcon = () => (
  <svg {...svg} width={12} height={12} strokeWidth={2.4}>
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);
