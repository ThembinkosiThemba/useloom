"use client";

import { CircleAlert, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";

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
    <p role="status" data-slot="loom-activity" data-kind={activity.kind} className={cx("flex items-center gap-2 text-sm text-loom-muted", className)}>
      {waiting ? (
        <span aria-hidden className="size-1.5 rounded-full bg-loom-warning" />
      ) : (
        <span aria-hidden className="flex gap-1">
          {[0, 1, 2].map((dot) => (
            <span key={dot} className="size-1.5 animate-pulse rounded-full bg-loom-accent" style={{ animationDelay: `${dot * 160}ms` }} />
          ))}
        </span>
      )}
      <span>{text}</span>
    </p>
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
  /** Shows a retry button, e.g. resending the last message or starting a new conversation. */
  readonly onRetry?: () => void;
  readonly retryLabel?: string;
  readonly className?: string;
}

/** The latest failure, with an optional way out. */
export function LoomErrorNotice({ error, onRetry, retryLabel, className }: LoomErrorNoticeProps) {
  const { labels } = useLoom();
  if (!error) return null;
  return (
    <div role="alert" data-slot="loom-error" className={cx("flex items-start gap-2.5 rounded-loom bg-loom-danger-soft px-3.5 py-2.5 text-sm text-loom-danger", className)}>
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-medium">{labels.error}</span>
        {error.message ? <span className="break-words opacity-80">{error.message}</span> : null}
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-loom-sm px-2 font-medium hover:bg-loom-danger/10 focus-visible:outline-2 focus-visible:outline-loom-ring"
        >
          <RotateCcw aria-hidden className="size-3.5" />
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
    <div data-slot="loom-empty" className={cx("flex flex-1 flex-col items-center justify-center gap-5 py-10 text-center", className)}>
      {icon ? <div className="text-loom-accent">{icon}</div> : null}
      <div className="flex flex-col gap-1.5">
        <h2 className="text-xl font-semibold tracking-tight text-balance text-loom-fg">{title ?? labels.empty}</h2>
        {description ? <p className="max-w-sm text-sm text-pretty text-loom-muted">{description}</p> : null}
      </div>
      {suggestions?.length ? (
        <ul className="grid w-full max-w-lg gap-2 sm:grid-cols-2">
          {suggestions.map((suggestion) => (
            <li key={suggestion}>
              <button
                type="button"
                onClick={() => onSuggestion?.(suggestion)}
                className="h-full w-full rounded-loom border border-loom-border bg-loom-surface px-3.5 py-2.5 text-left text-sm text-loom-fg transition-[background-color,border-color,translate] duration-150 ease-loom hover:-translate-y-px hover:border-loom-accent/40 hover:bg-loom-accent-soft focus-visible:outline-2 focus-visible:outline-loom-ring"
              >
                {suggestion}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
