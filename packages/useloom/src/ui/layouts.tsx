"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useSyncExternalStore,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { AgentChat, AgentIcon, CloseIcon, LoomStyles, cx, defaultLabels, type AgentChatProps, type AgentTheme } from "./chat";

interface OpenProps {
  /**
   * Names this panel or widget for `<AgentTrigger>` and `useAgentOpener`, which open it from
   * anywhere on the page. Defaults to the agent's name.
   */
  id?: string;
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
  /**
   * Show Loom's floating button that opens it. Set `false` to open it from your own UI instead,
   * e.g. an `<AgentTrigger>` in your navigation.
   */
  launcher?: boolean;
  /**
   * The agent's icon: any element, e.g. `<Bot size={22} />` from lucide-react or a Material Symbol.
   * Shown on the launcher, and on every `<AgentTrigger>` for this panel or widget that has no icon
   * of its own. Defaults to Loom's terminal mark.
   */
  icon?: ReactNode;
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
}

/** A panel docked to the side of the page: the agent built into your product. */
export function AgentPanel({
  id,
  side = "right",
  width = 400,
  mode = "overlay",
  launcher = true,
  icon,
  open,
  defaultOpen = false,
  onOpenChange,
  shortcut = "mod+k",
  theme = "system",
  className,
  labels,
  ...chat
}: AgentPanelProps) {
  const [isOpen, setOpen] = useOpenState(id ?? chat.agent, open, defaultOpen, onOpenChange);
  useSharedIcon(id ?? chat.agent, icon);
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
          {icon ?? <AgentIcon />}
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
  /**
   * Corner for the launcher and the agent's window. Default "bottom-right". Use a top corner when
   * an `<AgentTrigger>` in your navigation opens it.
   */
  position?: "bottom-right" | "bottom-left" | "top-right" | "top-left";
}

/** A floating window for the agent, opened from a launcher or from anywhere with `<AgentTrigger>`. */
export function AgentWidget({
  id,
  position = "bottom-right",
  launcher = true,
  icon,
  open,
  defaultOpen = false,
  onOpenChange,
  shortcut = false,
  theme = "system",
  className,
  labels,
  ...chat
}: AgentWidgetProps) {
  const [isOpen, setOpen] = useOpenState(id ?? chat.agent, open, defaultOpen, onOpenChange);
  useSharedIcon(id ?? chat.agent, icon);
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
      {launcher ? (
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
          {isOpen ? <CloseIcon size={22} /> : (icon ?? <AgentIcon />)}
        </button>
      ) : null}
    </>
  );
}

/** The agent in a container of its own, for a page or a card. */
export function AgentInline({ className, ...props }: AgentChatProps) {
  return <AgentChat {...props} className={cx("loom-inline", className)} />;
}

export interface AgentTriggerProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> {
  /** The panel or widget it opens: its `id`, which defaults to its agent's name. */
  agent: string;
  /** Icon before the label. Defaults to the panel's or widget's `icon`, then Loom's; `false` for none. */
  icon?: ReactNode | false;
  theme?: AgentTheme;
}

/**
 * Opens and closes an `AgentPanel` or `AgentWidget` from anywhere: your navigation, a toolbar, a
 * page. Style it with `className`; your styles win over Loom's.
 *
 *   <AgentTrigger agent="support">Ask support</AgentTrigger>
 */
export function AgentTrigger({ agent, icon, theme = "system", className, children, ...button }: AgentTriggerProps) {
  const { open, toggle } = useAgentOpener(agent);
  const shared = useSyncExternalStore(
    subscribe,
    () => icons.get(agent),
    () => undefined,
  );
  return (
    <>
      <LoomStyles />
      <button
        type="button"
        aria-label={children ? undefined : defaultLabels.open}
        {...button}
        className={cx("loom-root loom-trigger", className)}
        data-theme={theme}
        data-icon-only={!children || undefined}
        aria-expanded={open}
        onClick={toggle}
      >
        {icon === false ? null : (icon ?? shared ?? <AgentIcon size={16} />)}
        {children}
      </button>
    </>
  );
}

// Open state shared by each panel or widget and its openers, by id.
const openStates = new Map<string, boolean>();
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
function setShared(id: string, open: boolean | undefined) {
  if (openStates.get(id) === open) return;
  if (open === undefined) openStates.delete(id);
  else openStates.set(id, open);
  for (const listener of listeners) listener();
}

// Each panel's or widget's icon, by id, so its triggers show the same one.
const icons = new Map<string, ReactNode>();

function useSharedIcon(id: string, icon: ReactNode | undefined) {
  useEffect(() => {
    if (icon === undefined) return;
    icons.set(id, icon);
    for (const listener of listeners) listener();
    return () => {
      if (icons.get(id) !== icon) return;
      icons.delete(id);
      for (const listener of listeners) listener();
    };
  }, [id, icon]);
}

/**
 * Open state of the `AgentPanel` or `AgentWidget` with this id (its agent's name by default), for
 * openers of your own: `const { open, toggle } = useAgentOpener("support")`.
 */
export function useAgentOpener(id: string) {
  const open = useSyncExternalStore(
    subscribe,
    () => openStates.get(id) ?? false,
    () => false,
  );
  const setOpen = useCallback((next: boolean) => setShared(id, next), [id]);
  const toggle = useCallback(() => setShared(id, !(openStates.get(id) ?? false)), [id]);
  return { open, setOpen, toggle };
}

/** A layout's open state: controlled by `open`, or shared by id with its openers. */
function useOpenState(id: string, open: boolean | undefined, defaultOpen: boolean, onOpenChange?: (open: boolean) => void) {
  const shared = useSyncExternalStore(
    subscribe,
    () => openStates.get(id),
    () => undefined,
  );
  const value = open ?? shared ?? defaultOpen;
  const current = useRef(value);
  current.current = value;
  const notify = useRef(onOpenChange);
  notify.current = onOpenChange;

  // Register with openers on mount, and forget the state when the layout goes away.
  useEffect(() => {
    if (!openStates.has(id)) setShared(id, current.current);
    return () => setShared(id, undefined);
  }, [id]);

  // Controlled: mirror `open` for openers, and report what an opener asks for.
  useEffect(() => {
    if (open !== undefined) setShared(id, open);
  }, [id, open]);
  useEffect(() => {
    if (open !== undefined && shared !== undefined && shared !== open) notify.current?.(shared);
  }, [open, shared]);

  const set = useCallback(
    (next: boolean | ((open: boolean) => boolean)) => {
      const v = typeof next === "function" ? next(current.current) : next;
      if (v === current.current) return;
      if (open === undefined) setShared(id, v);
      notify.current?.(v);
    },
    [id, open],
  );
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
