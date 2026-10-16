"use client";

import { useState } from "react";
import { Icon } from "./icon";

export function CopyCommand({ command, className = "" }: { command: string; className?: string }) {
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
    <div
      className={`inline-flex h-11 max-w-full items-center gap-3 rounded-lg border border-border bg-code pr-1.5 pl-4 font-mono text-sm ${className}`}
    >
      <span aria-hidden className="text-muted select-none">
        $
      </span>
      <code className="truncate">{command}</code>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Copied" : `Copy "${command}"`}
        title={copied ? "Copied" : "Copy"}
        className="ml-auto grid size-8 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-subtle hover:text-foreground"
      >
        <Icon name={copied ? "check" : "content_copy"} size={16} className={copied ? "text-foreground" : ""} />
      </button>
      <span aria-live="polite" className="sr-only">
        {copied ? "Copied to clipboard" : ""}
      </span>
    </div>
  );
}
