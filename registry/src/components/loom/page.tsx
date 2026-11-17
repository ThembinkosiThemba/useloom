"use client";

import type { ReactNode } from "react";

import { LoomThread, type LoomThreadProps } from "@/components/loom/thread";
import { cx } from "@/lib/loom/utils";

export interface LoomPageProps extends LoomThreadProps {
  /** A column beside the conversation, e.g. your list of past conversations. Hidden on small screens. */
  readonly sidebar?: ReactNode;
}

/** The agent as a whole page, with an optional sidebar. It fills its container: give that the height, e.g. `h-dvh`. */
export function LoomPage({ sidebar, className, ...props }: LoomPageProps) {
  return (
    <div data-slot="loom-page" className={cx("flex h-full min-h-0 bg-loom-bg text-loom-fg", className)}>
      {sidebar ? <aside className="hidden w-72 shrink-0 flex-col overflow-y-auto border-r border-loom-border bg-loom-subtle md:flex">{sidebar}</aside> : null}
      <main className="min-w-0 flex-1">
        <LoomThread {...props} />
      </main>
    </div>
  );
}
