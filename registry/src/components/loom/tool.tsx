"use client";

import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/react/collapsible";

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
 * otherwise a row with the call's state that opens to its input and its result or error. An
 * approval for the call shows beneath it.
 */
export function LoomToolCard({ part, className }: LoomToolCardProps) {
  const { tools } = useLoom();
  const custom = tools[part.name]?.(part);
  if (custom !== undefined) return <>{custom}</>;
  return <DefaultToolCard part={part} className={className} />;
}

function DefaultToolCard({ part, className }: LoomToolCardProps) {
  const { labels } = useLoom();
  // A call streams its input as text first, then holds it parsed.
  const input = part.inputText ?? part.input;
  const hasInput = part.inputText !== undefined ? part.inputText.length > 0 : part.input !== undefined;
  const hasOutput = part.state === "completed" && part.output !== undefined;
  const failed = part.state === "failed";

  return (
    <div data-slot="loom-tool" data-state={part.state} className={cx("flex flex-col text-sm", className)}>
      <Collapsible>
        <CollapsibleTrigger className="group/trigger -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-loom-sm px-2 py-1.5 text-left transition-colors duration-150 hover:bg-loom-subtle focus-visible:outline-2 focus-visible:outline-loom-ring">
          <StateDot state={part.state} />
          <span className="min-w-0 truncate text-loom-fg">{part.label}</span>
          <span className="hidden min-w-0 flex-1 truncate font-mono text-xs text-loom-muted sm:inline">{part.name}</span>
          <span className={cx("ml-auto shrink-0 font-mono text-xs", failed ? "text-loom-danger" : "text-loom-muted")}>
            {labels.callStates[part.state] ?? part.state}
          </span>
        </CollapsibleTrigger>
        <CollapsiblePanel className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-loom">
          <div className="mt-1 mb-2 ml-[3px] flex flex-col gap-3 border-l border-loom-border pl-[18px]">
            {hasInput ? <Value label={labels.input} value={input} /> : null}
            {hasOutput ? <Value label={labels.output} value={part.output} /> : null}
            {part.error ? (
              <div className="flex flex-col gap-0.5">
                <span className="text-loom-danger">{part.error.message}</span>
                {part.error.hint ? <span className="text-loom-muted">{part.error.hint}</span> : null}
              </div>
            ) : null}
          </div>
        </CollapsiblePanel>
      </Collapsible>
      {part.interaction ? (
        <div className="mt-2 mb-1 ml-[3px] border-l-2 border-loom-fg pl-4 data-[settled]:border-loom-border" data-settled={part.interaction.status === "settled" || undefined}>
          <LoomInteractionCard interaction={part.interaction} bare />
        </div>
      ) : null}
    </div>
  );
}

function Value({ label, value }: { readonly label: string; readonly value: unknown }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="font-mono text-[11px] tracking-wider text-loom-muted uppercase">{label}</span>
      <pre className="max-h-64 overflow-auto font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap text-loom-fg">{formatValue(value)}</pre>
    </div>
  );
}

/** A dot whose color says where the call stands; it breathes while the call is in flight. */
function StateDot({ state }: { readonly state: string }) {
  const color =
    state === "completed"
      ? "bg-loom-success"
      : state === "failed"
        ? "bg-loom-danger"
        : state === "approval" || state === "requested" || state === "blocked"
          ? "bg-loom-warning"
          : state === "streaming" || state === "running"
            ? "bg-loom-fg animate-pulse"
            : "bg-loom-muted/50";
  return <span aria-hidden className={cx("size-[7px] shrink-0 rounded-full", color)} />;
}
