"use client";

import { useState } from "react";

export function CopyCommand({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be unavailable (insecure context); the command stays selectable.
    }
  }

  return (
    <button
      onClick={copy}
      className="group inline-flex h-11 items-center gap-3 rounded-lg border border-border bg-code px-4 font-mono text-sm transition-colors hover:border-foreground/30"
      aria-label={`Copy "${command}"`}
    >
      <span className="text-muted">$</span>
      <span>{command}</span>
      <span className="w-12 text-right text-xs text-muted group-hover:text-foreground">
        {copied ? "copied" : "copy"}
      </span>
    </button>
  );
}
