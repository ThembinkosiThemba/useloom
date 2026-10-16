"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { AgentChat, ChatIcon, CloseIcon, LoomStyles, cx, defaultLabels, type AgentChatProps } from "./chat";

interface OpenProps {
  /** Controlled open state. Leave out to let the component manage it. */
  open?: boolean;
  /** Initial open state when uncontrolled. Default false. */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /**
   * Keyboard shortcut that toggles it, e.g. "mod+k" (⌘ on Mac, Ctrl elsewhere), "alt+j",
   * "ctrl+shift+l". `false` turns it off.
   */
  shortcut?: string | false;
}

export interface AgentPanelProps extends Omit<AgentChatProps, "onClose">, OpenProps {
  /** Which edge the panel docks to. Default "right". */
  side?: "left" | "right";
  /** Panel width in pixels. Default 400. */
  width?: number;
  /**
   * "overlay" (default) slides over the page. "push" also pads `<body>` so the page makes room,
   * on screens wider than 640px.
   */
  mode?: "overlay" | "push";
  /** Show a round button that opens the panel. Default true; set false to open it your own way. */
  launcher?: boolean;
}

/** A panel docked to the side of the page, like an assistant built into the product. */
export function AgentPanel({
  side = "right",
  width = 400,
  mode = "overlay",
  launcher = true,
  open,
  defaultOpen = false,
  onOpenChange,
  shortcut = "mod+k",
  theme = "system",
  className,
  labels,
  ...chat
}: AgentPanelProps) {
  const [isOpen, setOpen] = useOpenState(open, defaultOpen, onOpenChange);
  const input = useRef<HTMLTextAreaElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  useShortcut(shortcut, () => setOpen((v) => !v));
  useFocusOnOpen(isOpen, input, launcherRef);

  // Push mode: make room for the panel by padding <body> while it is open.
  useEffect(() => {
    if (mode !== "push" || !isOpen) return;
    const html = document.documentElement;
    html.dataset.loomPush = side;
    html.style.setProperty("--loom-push", `${width}px`);
    return () => {
      delete html.dataset.loomPush;
      html.style.removeProperty("--loom-push");
    };
  }, [mode, isOpen, side, width]);

  return (
    <>
      <LoomStyles />
      {launcher && !isOpen ? (
        <button
          ref={launcherRef}
          type="button"
          className="loom-root loom-launcher"
          data-theme={theme}
          data-position={side === "left" ? "bottom-left" : "bottom-right"}
          aria-label={labels?.open ?? defaultLabels.open}
          onClick={() => setOpen(true)}
        >
          <ChatIcon />
        </button>
      ) : null}
      <aside
        className={cx("loom-root loom-panel", className)}
        data-theme={theme}
        data-side={side}
        data-mode={mode}
        data-open={isOpen}
        aria-labelledby={titleId}
        inert={!isOpen}
        style={{ "--loom-panel-width": `${width}px` } as CSSProperties}
        onKeyDown={(e) => closeOnEscape(e, () => setOpen(false))}
      >
        <span id={titleId} hidden>
          {labels?.title ?? defaultLabels.title}
        </span>
        <AgentChat {...chat} labels={labels} theme={theme} inputRef={input} onClose={() => setOpen(false)} />
      </aside>
    </>
  );
}

export interface AgentWidgetProps extends Omit<AgentChatProps, "onClose">, OpenProps {
  /** Corner for the launcher and the chat window. Default "bottom-right". */
  position?: "bottom-right" | "bottom-left";
}

/** A floating launcher that opens a chat window, like a help widget. */
export function AgentWidget({
  position = "bottom-right",
  open,
  defaultOpen = false,
  onOpenChange,
  shortcut = false,
  theme = "system",
  className,
  labels,
  ...chat
}: AgentWidgetProps) {
  const [isOpen, setOpen] = useOpenState(open, defaultOpen, onOpenChange);
  const input = useRef<HTMLTextAreaElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const dialogId = useId();
  useShortcut(shortcut, () => setOpen((v) => !v));
  useFocusOnOpen(isOpen, input, launcherRef);

  return (
    <>
      <LoomStyles />
      <div
        id={dialogId}
        role="dialog"
        aria-label={labels?.title ?? defaultLabels.title}
        className={cx("loom-root loom-popover", className)}
        data-theme={theme}
        data-position={position}
        hidden={!isOpen}
        onKeyDown={(e) => {
          closeOnEscape(e, () => setOpen(false));
          trapTab(e);
        }}
      >
        <AgentChat {...chat} labels={labels} theme={theme} inputRef={input} onClose={() => setOpen(false)} />
      </div>
      <button
        ref={launcherRef}
        type="button"
        className="loom-root loom-launcher"
        data-theme={theme}
        data-position={position}
        aria-label={isOpen ? (labels?.close ?? defaultLabels.close) : (labels?.open ?? defaultLabels.open)}
        aria-expanded={isOpen}
        aria-controls={dialogId}
        onClick={() => setOpen((v) => !v)}
      >
        {isOpen ? <CloseIcon size={22} /> : <ChatIcon />}
      </button>
    </>
  );
}

/** A chat that fills its container, for a page or a card of its own. */
export function AgentInline({ className, ...props }: AgentChatProps) {
  return <AgentChat {...props} className={cx("loom-inline", className)} />;
}

function useOpenState(open: boolean | undefined, defaultOpen: boolean, onOpenChange?: (open: boolean) => void) {
  const [inner, setInner] = useState(defaultOpen);
  const value = open ?? inner;
  const current = useRef(value);
  current.current = value;
  const notify = useRef(onOpenChange);
  notify.current = onOpenChange;
  const set = useCallback((next: boolean | ((open: boolean) => boolean)) => {
    const v = typeof next === "function" ? next(current.current) : next;
    if (v === current.current) return;
    setInner(v);
    notify.current?.(v);
  }, []);
  return [value, set] as const;
}

/** Calls `action` on a shortcut like "mod+k". `mod` is ⌘ on Apple platforms and Ctrl elsewhere. */
function useShortcut(shortcut: string | false, action: () => void) {
  const latest = useRef(action);
  latest.current = action;
  useEffect(() => {
    if (!shortcut) return;
    const keys = shortcut.toLowerCase().split("+").map((k) => k.trim());
    const key = keys.at(-1);
    const apple = /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);
    const wants = {
      ctrl: keys.includes("ctrl") || (keys.includes("mod") && !apple),
      meta: keys.includes("meta") || (keys.includes("mod") && apple),
      shift: keys.includes("shift"),
      alt: keys.includes("alt"),
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.ctrlKey !== wants.ctrl || e.metaKey !== wants.meta || e.shiftKey !== wants.shift || e.altKey !== wants.alt) return;
      if (e.key.toLowerCase() !== key) return;
      e.preventDefault();
      latest.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcut]);
}

/** Moves focus to the message box on open, and back to the launcher (or where it was) on close. */
function useFocusOnOpen(
  open: boolean,
  input: { current: HTMLTextAreaElement | null },
  launcher: { current: HTMLButtonElement | null },
) {
  const before = useRef<HTMLElement | null>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      if (!open) return;
    }
    if (open) {
      before.current = document.activeElement as HTMLElement | null;
      input.current?.focus();
    } else {
      (launcher.current ?? before.current)?.focus?.();
    }
  }, [open, input, launcher]);
}

function closeOnEscape(e: KeyboardEvent, close: () => void) {
  if (e.key === "Escape") {
    e.stopPropagation();
    close();
  }
}

/** Keeps Tab inside the element while it is open. */
function trapTab(e: KeyboardEvent<HTMLElement>) {
  if (e.key !== "Tab") return;
  const focusable = Array.from(
    e.currentTarget.querySelectorAll<HTMLElement>(
      'button:not([disabled]), textarea:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"]), summary',
    ),
  ).filter((el) => !el.closest("[hidden]"));
  if (focusable.length === 0) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}
