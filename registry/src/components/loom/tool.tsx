"use client";

import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/react/collapsible";
import { Ban, Bot, Check, ChevronRight, CircleAlert, Hourglass, LoaderCircle, Sparkles, Wrench } from "lucide-react";

import { LoomInteractionCard } from "@/components/loom/interaction";
import { useLoom } from "@/lib/loom/context";
import type { LoomToolPart } from "@/lib/loom/types";
import { cx, formatValue } from "@/lib/loom/utils";

export interface LoomToolCardProps {
  readonly part: LoomToolPart;
  readonly className?: string;
}

/**
 * A call the agent made. Uses the app's renderer for this tool when `LoomProvider` has one, and
 * otherwise a card that shows the call's state, its input as it streams, and its result or error.
 * An approval for the call shows inside the card, opened.
 */
export function LoomToolCard({ part, className }: LoomToolCardProps) {
  const { tools } = useLoom();
  const custom = tools[part.name]?.(part);
  if (custom !== undefined) return <>{custom}</>;
  return <DefaultToolCard part={part} className={className} />;
}

function DefaultToolCard({ part, className }: LoomToolCardProps) {
  const { labels } = useLoom();
  const asking = part.interaction?.status === "open";
  // A call streams its input as text first, then holds it parsed.
  const input = part.inputText ?? part.input;
  const hasInput = part.inputText !== undefined ? part.inputText.length > 0 : part.input !== undefined;
  const hasOutput = part.state === "completed" && part.output !== undefined;

  return (
    <div
      data-slot="loom-tool"
      data-state={part.state}
      className={cx(
        "rounded-loom border bg-loom-surface text-sm transition-colors duration-200 ease-loom",
        asking ? "border-loom-accent/40 shadow-loom" : "border-loom-border",
        className,
      )}
    >
      <Collapsible defaultOpen={asking}>
        <CollapsibleTrigger className="group/trigger flex w-full items-center gap-2.5 rounded-loom px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-loom-ring">
          <StateIcon part={part} />
          <span className="min-w-0 flex-1 truncate font-medium text-loom-fg">{part.label}</span>
          <span className={cx("shrink-0 text-xs", part.state === "failed" ? "text-loom-danger" : "text-loom-muted")}>
            {labels.callStates[part.state] ?? part.state}
          </span>
          <ChevronRight aria-hidden className="size-3.5 shrink-0 text-loom-muted transition-transform duration-200 ease-loom group-data-open/trigger:rotate-90" />
        </CollapsibleTrigger>
        <CollapsiblePanel className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-loom">
          <div className="flex flex-col gap-3 border-t border-loom-border px-3 py-2.5">
            {hasInput ? <Value label={labels.input} value={input} /> : null}
            {hasOutput ? <Value label={labels.output} value={part.output} /> : null}
            {part.error ? (
              <div className="flex flex-col gap-1 text-loom-danger">
                <span>{part.error.message}</span>
                {part.error.hint ? <span className="text-xs text-loom-muted">{part.error.hint}</span> : null}
              </div>
            ) : null}
          </div>
        </CollapsiblePanel>
      </Collapsible>
      {part.interaction ? (
        <div className="border-t border-loom-border px-3 py-3">
          <LoomInteractionCard interaction={part.interaction} bare />
        </div>
      ) : null}
    </div>
  );
}

function Value({ label, value }: { readonly label: string; readonly value: unknown }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium tracking-wide text-loom-muted uppercase">{label}</span>
      <pre className="max-h-64 overflow-auto rounded-loom-sm bg-loom-subtle px-2.5 py-2 font-mono text-xs leading-relaxed whitespace-pre-wrap text-loom-fg">
        {formatValue(value)}
      </pre>
    </div>
  );
}

function StateIcon({ part }: { readonly part: LoomToolPart }) {
  const base = "size-4 shrink-0";
  switch (part.state) {
    case "streaming":
    case "running":
      return <LoaderCircle aria-hidden className={cx(base, "animate-spin text-loom-accent")} />;
    case "requested":
    case "blocked":
    case "approval":
      return <Hourglass aria-hidden className={cx(base, "text-loom-warning")} />;
    case "completed":
      return <Check aria-hidden className={cx(base, "text-loom-success")} />;
    case "failed":
      return <CircleAlert aria-hidden className={cx(base, "text-loom-danger")} />;
    case "rejected":
    case "cancelled":
      return <Ban aria-hidden className={cx(base, "text-loom-muted")} />;
    default:
      return part.kind === "agent" ? (
        <Bot aria-hidden className={cx(base, "text-loom-muted")} />
      ) : part.kind === "skill" ? (
        <Sparkles aria-hidden className={cx(base, "text-loom-muted")} />
      ) : (
        <Wrench aria-hidden className={cx(base, "text-loom-muted")} />
      );
  }
}
