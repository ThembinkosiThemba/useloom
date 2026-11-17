"use client";

import { Check, Copy } from "lucide-react";
import { useState, type ReactNode } from "react";

/** Copies `text`; shows it worked for a moment. */
export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() =>
        void navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        })
      }
      className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium text-muted transition-colors hover:bg-subtle hover:text-foreground"
    >
      {copied ? <Check size={13} /> : <Copy size={13} />}
      {copied ? "Copied" : label}
    </button>
  );
}

export interface SourceFile {
  readonly target: string;
  readonly content: string;
  readonly code: ReactNode;
}

/** Preview and Code, as tabs over one ruled frame. Code lists every file the item installs. */
export function ItemView({ preview, files }: { preview: ReactNode | null; files: readonly SourceFile[] }) {
  const [tab, setTab] = useState<"preview" | "code">(preview ? "preview" : "code");
  const [file, setFile] = useState(0);
  const current = files[file];

  return (
    <div className="border-y border-border">
      <div role="tablist" className="flex h-11 items-center gap-1 border-b border-border px-3 sm:px-5">
        {(preview ? (["preview", "code"] as const) : (["code"] as const)).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className="rounded-md px-2.5 py-1 text-sm/5 font-medium text-muted capitalize hover:text-foreground aria-selected:bg-foreground aria-selected:text-background"
          >
            {t}
          </button>
        ))}
        {tab === "code" && current ? (
          <div className="ml-auto">
            <CopyButton text={current.content} />
          </div>
        ) : null}
      </div>
      {tab === "preview" && preview ? (
        <div className="flex min-h-80 items-center justify-center bg-loom-bg px-5 py-10 sm:px-10 lg:px-16">{preview}</div>
      ) : current ? (
        <div>
          {files.length > 1 ? (
            <div className="flex gap-1 overflow-x-auto border-b border-border px-3 py-2 sm:px-5">
              {files.map((f, i) => (
                <button
                  key={f.target}
                  type="button"
                  onClick={() => setFile(i)}
                  aria-pressed={i === file}
                  className="shrink-0 rounded-md px-2 py-1 font-mono text-xs text-muted hover:text-foreground aria-pressed:bg-subtle aria-pressed:text-foreground"
                >
                  {f.target}
                </button>
              ))}
            </div>
          ) : (
            <p className="border-b border-border px-5 py-2 font-mono text-xs text-muted">{current.target}</p>
          )}
          <pre className="max-h-[640px] overflow-auto bg-code px-5 py-4 font-mono text-[12.5px] leading-relaxed">{current.code}</pre>
        </div>
      ) : null}
    </div>
  );
}
