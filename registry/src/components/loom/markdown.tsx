"use client";

import { Streamdown } from "streamdown";

import { cx } from "@/lib/loom/utils";

export interface LoomMarkdownProps {
  readonly children: string;
  /** The text is still streaming: Streamdown completes unfinished Markdown and shows a caret. */
  readonly streaming?: boolean;
  readonly className?: string;
}

/** Agent replies as Markdown, safe to render while they stream. */
export function LoomMarkdown({ children, streaming = false, className }: LoomMarkdownProps) {
  return (
    <Streamdown
      isAnimating={streaming}
      caret={streaming ? "block" : undefined}
      className={cx(
        "text-[0.9375rem] leading-relaxed text-loom-fg",
        "[&_a]:text-loom-accent [&_a]:underline [&_a]:underline-offset-2",
        "[&_code]:rounded-[0.3rem] [&_code]:bg-loom-subtle [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-[0.875em]",
        className,
      )}
    >
      {children}
    </Streamdown>
  );
}
