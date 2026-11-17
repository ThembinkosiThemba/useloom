"use client";

import {
  Bot,
  Check,
  Copy,
  Monitor,
  Moon,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { AGENT_PROMPT, THEME_KEY } from "@/lib/utils";

/** Copies text to the clipboard; `copied` stays true for a moment after. */
function useCopy(text: string) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be unavailable (insecure context); the text stays selectable.
    }
  }

  return { copied, copy };
}

export function CopyCommand({
  command,
  className = "",
}: {
  command: string;
  className?: string;
}) {
  const { copied, copy } = useCopy(command);

  return (
    <div
      className={`flex h-14 w-full max-w-[560px] items-center gap-3 rounded-md border border-foreground/90 bg-code pr-1.5 pl-4 font-mono text-[14px] ${className}`}
    >
      <span aria-hidden className="text-muted select-none">
        $
      </span>
      <code className="min-w-0 flex-1 truncate">{command}</code>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Copied" : `Copy "${command}"`}
        className="flex h-11 shrink-0 items-center gap-2 rounded-[5px] bg-signal px-3.5 font-sans text-sm font-semibold text-signal-foreground transition-[filter,scale] duration-150 hover:brightness-95 active:scale-[0.97]"
      >
        {copied ? <Check size={16} /> : <Copy size={16} />}
        <span className="max-sm:sr-only">{copied ? "Copied" : "Copy"}</span>
      </button>
      <span aria-live="polite" className="sr-only">
        {copied ? "Copied to clipboard" : ""}
      </span>
    </div>
  );
}

/** Copies the setup prompt, to paste into a coding agent. */
export function CopyPrompt({ className = "" }: { className?: string }) {
  const { copied, copy } = useCopy(AGENT_PROMPT);

  return (
    <button
      type="button"
      onClick={copy}
      title="Copy a setup prompt for your coding agent"
      className={`inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-foreground ${className}`}
    >
      {copied ? <Check size={16} /> : <Bot size={16} />}
      {copied ? "Prompt copied" : "Copy for agents"}
      <span aria-live="polite" className="sr-only">
        {copied ? "Setup prompt copied to clipboard" : ""}
      </span>
    </button>
  );
}

type Theme = "system" | "light" | "dark";

const THEMES: { value: Theme; label: string; icon: LucideIcon }[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    return stored === "light" || stored === "dark" ? stored : "system";
  } catch {
    return "system";
  }
}

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  // Switch in one frame: no colors easing between themes.
  const freeze = document.createElement("style");
  freeze.textContent = "*,*::before,*::after{transition:none!important}";
  document.head.appendChild(freeze);

  if (theme === "system") delete root.dataset.theme;
  else root.dataset.theme = theme;
  try {
    if (theme === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage can be blocked; the choice still applies to this page.
  }

  void getComputedStyle(root).opacity;
  setTimeout(() => freeze.remove(), 1);
  for (const listener of listeners) listener();
}

export function ThemeSwitcher({ className = "" }: { className?: string }) {
  // Unknown until hydrated: the server can't see the stored choice.
  const theme = useSyncExternalStore(subscribe, readTheme, () => null);

  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className={`inline-flex items-center gap-0.5 rounded-full border border-border p-0.5 ${className}`}
    >
      {THEMES.map((option) => {
        const active = theme === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={option.label}
            title={option.label}
            onClick={() => applyTheme(option.value)}
            className={`grid size-7 place-items-center rounded-full transition-colors ${
              active
                ? "bg-subtle text-foreground shadow-[inset_0_0_0_1px_var(--border)]"
                : "text-muted hover:text-foreground"
            }`}
          >
            <option.icon size={14} />
          </button>
        );
      })}
    </div>
  );
}
