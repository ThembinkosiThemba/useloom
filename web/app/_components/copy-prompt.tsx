"use client";

import { useState } from "react";
import { AGENT_PROMPT } from "./agent-prompt";
import { Icon } from "./icon";

/** Copies the setup prompt, to paste into a coding agent. */
export function CopyPrompt({ className = "" }: { className?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(AGENT_PROMPT);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be unavailable (insecure context).
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      title="Copy a setup prompt for your coding agent"
      className={`inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-medium transition-colors hover:bg-subtle ${className}`}
    >
      <Icon name={copied ? "check" : "smart_toy"} size={18} />
      {copied ? "Prompt copied" : "Copy for agents"}
      <span aria-live="polite" className="sr-only">
        {copied ? "Setup prompt copied to clipboard" : ""}
      </span>
    </button>
  );
}
