"use client";

import { LoomThread, type LoomThreadProps } from "@/components/loom/thread";
import { cx } from "@/lib/loom/utils";

export type LoomInlineProps = LoomThreadProps;

/** The agent inside the page, in a card of its own: on a help page, a dashboard tile, a modal. */
export function LoomInline({ className, ...props }: LoomInlineProps) {
  return (
    <div data-slot="loom-inline" className={cx("flex h-[600px] min-h-0 flex-col overflow-hidden rounded-loom border border-loom-border bg-loom-bg", className)}>
      <LoomThread {...props} />
    </div>
  );
}
