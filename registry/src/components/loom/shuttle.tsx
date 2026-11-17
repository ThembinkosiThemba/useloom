"use client";

import { useEffect, useRef } from "react";

import { cx } from "@/lib/loom/utils";

/**
 * Loom's working indicator: a short track with a bar passing back and forth across it, like a
 * shuttle through the warp. Shown wherever something is in flight. Holds still, centered, when
 * people ask for less motion.
 */
export function LoomShuttle({ className }: { readonly className?: string }) {
  const bar = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = bar.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const run = el.animate([{ transform: "translateX(0)" }, { transform: "translateX(10px)" }], {
      duration: 650,
      direction: "alternate",
      iterations: Infinity,
      easing: "cubic-bezier(0.77, 0, 0.175, 1)",
    });
    return () => run.cancel();
  }, []);

  return (
    <span aria-hidden className={cx("relative inline-flex h-[2px] w-4 shrink-0 overflow-hidden rounded-full bg-loom-border", className)}>
      <span ref={bar} className="h-full w-1.5 rounded-full bg-loom-fg motion-reduce:translate-x-[5px]" />
    </span>
  );
}

/** The glyph for where a call or request stands, in the state's color. */
export function LoomStateMark({ state, className }: { readonly state: string; readonly className?: string }) {
  if (state === "streaming" || state === "running") return <LoomShuttle className={className} />;
  const [glyph, color] =
    state === "completed" || state === "accepted"
      ? ["✓", "text-loom-success"]
      : state === "failed"
        ? ["×", "text-loom-danger"]
        : state === "approval" || state === "requested" || state === "blocked" || state === "open"
          ? ["?", "text-loom-warning"]
          : ["–", "text-loom-muted"];
  return (
    <span aria-hidden className={cx("inline-flex w-4 shrink-0 justify-center font-mono text-[13px] leading-none font-medium", color, className)}>
      {glyph}
    </span>
  );
}
