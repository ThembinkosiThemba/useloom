"use client";

import { useSyncExternalStore } from "react";
import { Icon, type IconName } from "./icon";
import { THEME_KEY as KEY } from "./theme-script";

type Theme = "system" | "light" | "dark";

const OPTIONS: { value: Theme; label: string; icon: IconName }[] = [
  { value: "system", label: "System", icon: "desktop_windows" },
  { value: "light", label: "Light", icon: "light_mode" },
  { value: "dark", label: "Dark", icon: "dark_mode" },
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

function read(): Theme {
  try {
    const stored = localStorage.getItem(KEY);
    return stored === "light" || stored === "dark" ? stored : "system";
  } catch {
    return "system";
  }
}

function apply(theme: Theme) {
  const root = document.documentElement;
  // Switch in one frame: no colors easing between themes.
  const freeze = document.createElement("style");
  freeze.textContent = "*,*::before,*::after{transition:none!important}";
  document.head.appendChild(freeze);

  if (theme === "system") delete root.dataset.theme;
  else root.dataset.theme = theme;
  try {
    if (theme === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, theme);
  } catch {
    // Storage can be blocked; the choice still applies to this page.
  }

  void getComputedStyle(root).opacity;
  setTimeout(() => freeze.remove(), 1);
  for (const listener of listeners) listener();
}

export function ThemeSwitcher({ className = "" }: { className?: string }) {
  // Unknown until hydrated: the server can't see the stored choice.
  const theme = useSyncExternalStore(subscribe, read, () => null);

  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className={`inline-flex items-center gap-0.5 rounded-full border border-border p-0.5 ${className}`}
    >
      {OPTIONS.map((option) => {
        const active = theme === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={option.label}
            title={option.label}
            onClick={() => apply(option.value)}
            className={`grid size-7 place-items-center rounded-full transition-colors ${
              active ? "bg-subtle text-foreground shadow-[inset_0_0_0_1px_var(--border)]" : "text-muted hover:text-foreground"
            }`}
          >
            <Icon name={option.icon} size={16} />
          </button>
        );
      })}
    </div>
  );
}
