"use client";

import type { ReactNode } from "react";

import { LoomSessionList, type LoomSessionListProps } from "@/components/loom/session-list";
import { LoomThread, type LoomThreadProps } from "@/components/loom/thread";
import { LoomProvider } from "@/lib/loom/context";
import { cx } from "@/lib/loom/utils";

export interface LoomPageProps extends LoomThreadProps {
  /** Past conversations for the sidebar: renders a `LoomSessionList` with these props. */
  readonly sessions?: LoomSessionListProps;
  /** A column of your own beside the conversation, instead of `sessions`. Hidden on small screens. */
  readonly sidebar?: ReactNode;
}

/** The agent as a whole page, with past conversations or a sidebar of your own. It fills its container: give that the height, e.g. `h-dvh`. */
export function LoomPage({ sessions, sidebar, className, ...props }: LoomPageProps) {
  const side =
    sidebar ??
    (sessions ? (
      <LoomProvider labels={props.labels}>
        <LoomSessionList {...sessions} />
      </LoomProvider>
    ) : null);
  return (
    <div data-slot="loom-page" className={cx("flex h-full min-h-0 bg-loom-bg text-loom-fg", className)}>
      {side ? <aside className="hidden w-72 shrink-0 flex-col overflow-y-auto border-r border-loom-border bg-loom-subtle md:flex">{side}</aside> : null}
      <main className="min-w-0 flex-1">
        <LoomThread {...props} />
      </main>
    </div>
  );
}
