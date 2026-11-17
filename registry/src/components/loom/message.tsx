"use client";

import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/react/collapsible";
import { Check, ChevronRight, Copy, FileText } from "lucide-react";
import { useState } from "react";

import { LoomInteractionCard } from "@/components/loom/interaction";
import { LoomMarkdown } from "@/components/loom/markdown";
import { LoomToolCard } from "@/components/loom/tool";
import { useLoom } from "@/lib/loom/context";
import type { LoomFilePart, LoomMessage, LoomPart, LoomReasoningPart } from "@/lib/loom/types";
import { cx } from "@/lib/loom/utils";

export interface LoomMessageViewProps {
  readonly message: LoomMessage;
  readonly className?: string;
}

/** One message: the person's on the right in a bubble, the agent's full width with its work inline. */
export function LoomMessageView({ message, className }: LoomMessageViewProps) {
  const { labels } = useLoom();
  const user = message.role === "user";
  const status = message.metadata?.status;
  const text = message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("\n\n");

  return (
    <article
      data-slot="loom-message"
      data-role={message.role}
      data-status={status}
      className={cx("group/message flex flex-col gap-2", user ? "items-end" : "items-stretch", className)}
    >
      {message.parts.map((part, index) => (
        <LoomPartView key={partKey(part, index)} part={part} user={user} />
      ))}
      {status === "failed" ? <p className="text-xs text-loom-danger">{labels.error}</p> : null}
      {!user && status === "complete" && text ? <CopyButton text={text} /> : null}
    </article>
  );
}

function LoomPartView({ part, user }: { readonly part: LoomPart; readonly user: boolean }) {
  switch (part.type) {
    case "text":
      return user ? (
        <div className="max-w-[85%] rounded-loom rounded-br-loom-sm bg-loom-user px-3.5 py-2 text-[0.9375rem] leading-relaxed whitespace-pre-wrap text-loom-user-fg">
          {part.text}
        </div>
      ) : (
        <LoomMarkdown streaming={part.state === "streaming"}>{part.text}</LoomMarkdown>
      );
    case "reasoning":
      return <Reasoning part={part} />;
    case "file":
      return <FileView part={part} />;
    case "tool":
      return part.hidden ? null : <LoomToolCard part={part} />;
    case "interaction":
      return <LoomInteractionCard interaction={part} />;
    default:
      return null;
  }
}

function Reasoning({ part }: { readonly part: LoomReasoningPart }) {
  const { labels } = useLoom();
  const live = part.state === "streaming";
  return (
    <Collapsible className="text-sm">
      <CollapsibleTrigger className="group/trigger inline-flex items-center gap-1 rounded-loom-sm py-0.5 text-loom-muted transition-colors duration-150 ease-loom hover:text-loom-fg focus-visible:outline-2 focus-visible:outline-loom-ring">
        <ChevronRight aria-hidden className="size-3.5 transition-transform duration-200 ease-loom group-data-open/trigger:rotate-90" />
        <span className={cx(live && "animate-pulse")}>{live ? labels.thinking : labels.thought}</span>
      </CollapsibleTrigger>
      <CollapsiblePanel className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-loom">
        <p className="mt-1.5 border-l-2 border-loom-border pl-3 leading-relaxed whitespace-pre-wrap text-loom-muted">{part.text}</p>
      </CollapsiblePanel>
    </Collapsible>
  );
}

function FileView({ part }: { readonly part: LoomFilePart }) {
  if (part.url && part.mediaType.startsWith("image/")) {
    return <img src={part.url} alt={part.filename ?? ""} className="max-h-64 max-w-[85%] rounded-loom border border-loom-border object-cover" />;
  }
  const body = (
    <>
      <FileText aria-hidden className="size-4 shrink-0 text-loom-muted" />
      <span className="truncate">{part.filename ?? part.mediaType}</span>
    </>
  );
  const chip = "inline-flex max-w-[85%] items-center gap-2 rounded-loom-sm border border-loom-border bg-loom-surface px-2.5 py-1.5 text-sm";
  return part.url ? (
    <a href={part.url} target="_blank" rel="noreferrer" className={cx(chip, "hover:bg-loom-subtle")}>
      {body}
    </a>
  ) : (
    <span className={chip}>{body}</span>
  );
}

function CopyButton({ text }: { readonly text: string }) {
  const { labels } = useLoom();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={copied ? labels.copied : labels.copy}
      title={copied ? labels.copied : labels.copy}
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
      className="inline-grid size-7 place-items-center self-start rounded-loom-sm text-loom-muted opacity-0 transition-opacity duration-150 ease-loom group-hover/message:opacity-100 hover:bg-loom-subtle hover:text-loom-fg focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-loom-ring"
    >
      {copied ? <Check aria-hidden className="size-3.5" /> : <Copy aria-hidden className="size-3.5" />}
    </button>
  );
}

function partKey(part: LoomPart, index: number): string {
  if (part.type === "tool") return part.callId;
  if (part.type === "interaction") return part.interactionId;
  if ((part.type === "text" || part.type === "reasoning") && part.id) return part.id;
  return String(index);
}
