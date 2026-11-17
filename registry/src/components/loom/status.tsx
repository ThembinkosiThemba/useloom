"use client";

import { ArrowRight } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { useLoom } from "@/lib/loom/context";
import type { LoomActivity } from "@/lib/loom/types";
import { cx, fill, humanize } from "@/lib/loom/utils";

export interface LoomActivityLineProps {
  readonly activity: LoomActivity;
  readonly status: "idle" | "busy" | "resuming";
  readonly className?: string;
}

/** What the agent is doing right now, in a few words. Renders nothing while it's idle. */
export function LoomActivityLine({ activity, status, className }: LoomActivityLineProps) {
  const { labels } = useLoom();
  const text = describe(activity, labels) ?? (status === "idle" ? undefined : labels.working);
  if (!text) return null;
  const waiting = activity.kind === "waiting-on-interaction";
  return (
    <p role="status" data-slot="loom-activity" data-kind={activity.kind} className={cx("flex items-center gap-2.5 font-mono text-xs text-loom-muted", className)}>
      {waiting ? <span aria-hidden className="size-[7px] rounded-full bg-loom-warning" /> : <Spinner />}
      <span>{text}</span>
    </p>
  );
}

const FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];

/** A braille spinner: steady, text-sized, and still when people ask for less motion. */
function Spinner() {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setFrame((f) => (f + 1) % FRAMES.length), 80);
    return () => window.clearInterval(id);
  }, []);
  return (
    <span aria-hidden className="w-[7px] text-loom-fg">
      {FRAMES[frame]}
    </span>
  );
}

function describe(activity: LoomActivity, labels: ReturnType<typeof useLoom>["labels"]): string | undefined {
  switch (activity.kind) {
    case "thinking":
      return labels.thinking;
    case "compacting":
      return labels.compacting;
    case "calling":
      return fill(labels.calling, { names: activity.names.map(humanize).join(", ") });
    case "waiting-on-interaction":
      return labels.waitingOnYou;
    case "waiting-on-tasks":
      return labels.working;
    default:
      return undefined;
  }
}

export interface LoomErrorNoticeProps {
  readonly error: Error | undefined;
  /** Shows a retry action, e.g. resending the last message or starting a new conversation. */
  readonly onRetry?: () => void;
  readonly retryLabel?: string;
  readonly className?: string;
}

/** The latest failure, with an optional way out. */
export function LoomErrorNotice({ error, onRetry, retryLabel, className }: LoomErrorNoticeProps) {
  const { labels } = useLoom();
  if (!error) return null;
  return (
    <div role="alert" data-slot="loom-error" className={cx("flex flex-col gap-1 text-sm", className)}>
      <span className="flex items-center gap-2 font-medium text-loom-danger">
        <span aria-hidden className="size-[7px] rounded-full bg-loom-danger" />
        {labels.error}
      </span>
      {error.message ? <span className="pl-[15px] break-words text-loom-muted">{error.message}</span> : null}
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 ml-[15px] self-start text-loom-fg underline decoration-loom-border underline-offset-4 hover:decoration-loom-fg focus-visible:outline-2 focus-visible:outline-loom-ring"
        >
          {retryLabel ?? labels.newSession}
        </button>
      ) : null}
    </div>
  );
}

export interface LoomEmptyStateProps {
  readonly title?: ReactNode;
  readonly description?: ReactNode;
  /** Prompts to start from; choosing one sends it. */
  readonly suggestions?: readonly string[];
  readonly onSuggestion?: (text: string) => void;
  readonly icon?: ReactNode;
  readonly className?: string;
}

/** The start of a conversation: a greeting and a few prompts to begin with. */
export function LoomEmptyState({ title, description, suggestions, onSuggestion, icon, className }: LoomEmptyStateProps) {
  const { labels } = useLoom();
  return (
    <div data-slot="loom-empty" className={cx("flex flex-1 flex-col justify-end gap-6 pt-16 pb-2", className)}>
      <div className="flex flex-col gap-2">
        {icon ? <div className="mb-2 text-loom-fg">{icon}</div> : null}
        <h2 className="text-2xl font-medium tracking-[-0.03em] text-balance text-loom-fg">{title ?? labels.empty}</h2>
        {description ? <p className="max-w-sm text-sm text-pretty text-loom-muted">{description}</p> : null}
      </div>
      {suggestions?.length ? (
        <ul className="flex flex-col border-t border-loom-border">
          {suggestions.map((suggestion) => (
            <li key={suggestion} className="border-b border-loom-border">
              <button
                type="button"
                onClick={() => onSuggestion?.(suggestion)}
                className="group/suggestion flex w-full items-center gap-3 py-3 text-left text-sm text-loom-muted transition-colors duration-150 hover:text-loom-fg focus-visible:outline-2 focus-visible:outline-loom-ring"
              >
                <span className="flex-1">{suggestion}</span>
                <ArrowRight aria-hidden className="size-3.5 -translate-x-1 opacity-0 transition-[opacity,translate] duration-150 ease-loom group-hover/suggestion:translate-x-0 group-hover/suggestion:opacity-100" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
