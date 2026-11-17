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
        "[&_a]:underline [&_a]:decoration-loom-border [&_a]:underline-offset-4 [&_a:hover]:decoration-loom-fg",
        "[&_:not(pre)>code]:rounded-[0.3rem] [&_:not(pre)>code]:bg-loom-subtle [&_:not(pre)>code]:px-1 [&_:not(pre)>code]:py-0.5 [&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-[0.85em]",
        className,
      )}
    >
      {children}
    </Streamdown>
  );
}
