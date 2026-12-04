"use client";

import { SquarePen, Trash2 } from "lucide-react";
import { useMemo, useState, useSyncExternalStore } from "react";

import { useLoom, type LoomLabels } from "@/lib/loom/context";
import type { LoomSessionSummary } from "@/lib/loom/types";
import { cx, fill } from "@/lib/loom/utils";

export interface LoomSessionListProps {
  /** Past conversations, from your own store. Sorted newest first for you. */
  readonly sessions: readonly LoomSessionSummary[];
  /** The conversation on screen. */
  readonly currentId?: string;
  readonly onSelect: (id: string) => void;
  /** Starts a new conversation. Without it, the New conversation button is hidden. */
  readonly onNew?: () => void;
  /** Deletes a conversation. Without it, rows have no delete button. */
  readonly onDelete?: (id: string) => void;
  /** Asks "Delete / Cancel" in the row before `onDelete`. Default `true`; turn it off if you confirm elsewhere. */
  readonly confirmDelete?: boolean;
  readonly className?: string;
}

/**
 * Past conversations, grouped by when they last changed, with a button for a new one. `LoomPage`
 * shows it as its sidebar when you pass it `sessions`.
 */
export function LoomSessionList({ sessions, currentId, onSelect, onNew, onDelete, confirmDelete = true, className }: LoomSessionListProps) {
  const { labels } = useLoom();
  const [confirming, setConfirming] = useState<string>();
  // The clock is read only in the browser, so server and prerendered HTML don't depend on it.
  const midnight = useSyncExternalStore(noSubscription, todayAtMidnight, () => undefined);
  const groups = useMemo(() => groupByDay(sessions, labels, midnight), [sessions, labels, midnight]);

  return (
    <nav data-slot="loom-session-list" aria-label={labels.conversations} className={cx("flex min-h-0 flex-col gap-3 p-3 text-sm", className)}>
      {onNew ? (
        <button
          type="button"
          onClick={onNew}
          className="flex h-9 items-center gap-2 rounded-loom-sm px-2.5 font-medium text-loom-fg transition-colors duration-150 ease-loom hover:bg-loom-bg focus-visible:outline-2 focus-visible:outline-loom-ring"
        >
          <SquarePen aria-hidden className="size-4 text-loom-muted" />
          {labels.newSession}
        </button>
      ) : null}
      {groups.map((group) => (
        <section key={group.label} aria-label={group.label || undefined} className="flex flex-col gap-0.5">
          {group.label ? <h3 className="px-2.5 pb-1 text-xs text-loom-muted">{group.label}</h3> : null}
          <ul className="flex flex-col gap-0.5">
            {group.sessions.map((session) => {
              const current = session.id === currentId;
              return (
                <li key={session.id} className="group/session relative">
                  {confirming === session.id && onDelete ? (
                    <div
                      role="group"
                      aria-label={fill(labels.deleteSession, { title: session.title })}
                      onKeyDown={(event) => event.key === "Escape" && setConfirming(undefined)}
                      className="flex h-9 items-center gap-1 rounded-loom-sm bg-loom-bg pr-1 pl-2.5"
                    >
                      <span className="flex-1 truncate text-loom-muted">{session.title}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirming(undefined);
                          onDelete(session.id);
                        }}
                        className={cx(rowAction, "text-loom-danger hover:bg-loom-danger-soft")}
                      >
                        {labels.confirmDelete}
                      </button>
                      <button type="button" autoFocus onClick={() => setConfirming(undefined)} className={cx(rowAction, "text-loom-muted hover:bg-loom-subtle hover:text-loom-fg")}>
                        {labels.cancelDelete}
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        aria-current={current ? "page" : undefined}
                        onClick={() => onSelect(session.id)}
                        className={cx(
                          "flex h-9 w-full items-center rounded-loom-sm px-2.5 text-left transition-colors duration-150 ease-loom focus-visible:outline-2 focus-visible:outline-loom-ring",
                          current ? "bg-loom-bg font-medium text-loom-fg" : "text-loom-muted hover:bg-loom-bg/60 hover:text-loom-fg",
                          onDelete && "pr-9",
                        )}
                      >
                        <span className="truncate">{session.title}</span>
                      </button>
                      {onDelete ? (
                        <button
                          type="button"
                          aria-label={fill(labels.deleteSession, { title: session.title })}
                          title={fill(labels.deleteSession, { title: session.title })}
                          onClick={() => (confirmDelete ? setConfirming(session.id) : onDelete(session.id))}
                          className={cx(
                            "absolute top-1/2 right-1 inline-grid size-7 -translate-y-1/2 place-items-center rounded-[0.3rem] text-loom-muted opacity-0 transition-opacity duration-150 ease-loom",
                            "group-hover/session:opacity-100 hover:text-loom-danger focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-loom-ring",
                            current && "opacity-100",
                          )}
                        >
                          <Trash2 aria-hidden className="size-3.5" />
                        </button>
                      ) : null}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </nav>
  );
}

const rowAction =
  "h-7 rounded-[0.3rem] px-2 text-xs font-medium transition-colors duration-150 ease-loom focus-visible:outline-2 focus-visible:outline-loom-ring";

const DAY = 24 * 60 * 60 * 1000;

const noSubscription = () => () => {};
const todayAtMidnight = () => new Date().setHours(0, 0, 0, 0);

/** Today, Yesterday, Previous 7 days and Older, newest first, skipping empty groups. One unlabelled group until the clock is read. */
function groupByDay(sessions: readonly LoomSessionSummary[], labels: LoomLabels, midnight: number | undefined) {
  const sorted = [...sessions].sort((a, b) => time(b.updatedAt) - time(a.updatedAt));
  if (midnight === undefined) return sorted.length > 0 ? [{ label: "", sessions: sorted }] : [];
  const buckets = [
    { label: labels.today, from: midnight },
    { label: labels.yesterday, from: midnight - DAY },
    { label: labels.previousWeek, from: midnight - 7 * DAY },
    { label: labels.older, from: -Infinity },
  ].map((bucket) => ({ ...bucket, sessions: [] as LoomSessionSummary[] }));
  for (const session of sorted) buckets.find((bucket) => time(session.updatedAt) >= bucket.from)?.sessions.push(session);
  return buckets.filter((bucket) => bucket.sessions.length > 0);
}

/** Milliseconds since the epoch; a date that doesn't parse counts as oldest. */
function time(value: LoomSessionSummary["updatedAt"]): number {
  const ms = value instanceof Date ? value.getTime() : typeof value === "number" ? value : Date.parse(value);
  return Number.isNaN(ms) ? 0 : ms;
}
