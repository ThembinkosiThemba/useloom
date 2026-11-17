"use client";

import { createPopoverController, Popover, PopoverContent, PopoverTrigger } from "@ui-sdk/react/popover";
import { MessageCircle, X } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

import { LoomThread, type LoomThreadProps } from "@/components/loom/thread";
import { defaultLabels } from "@/lib/loom/context";
import { cx } from "@/lib/loom/utils";

/** Creates a controller to share between a `LoomWidget` and buttons of your own (`LoomWidgetTrigger`). */
export const createLoomWidgetController = () => createPopoverController<unknown, string>();

/** Opens and closes a `LoomWidget` from anywhere: `controller.open()`, `controller.close()`. */
export type LoomWidgetController = ReturnType<typeof createLoomWidgetController>;

/** A button of your own, e.g. in your navigation, that opens the widget it shares a controller with. */
export const LoomWidgetTrigger = PopoverTrigger;

/** Reasons that would close a chat someone is still using: clicking the page, tabbing away. */
const KEEP_OPEN = new Set(["outside-press", "focus-out", "window-blur"]);

export interface LoomWidgetProps extends Omit<LoomThreadProps, "onClose"> {
  /** Corner for the launcher. Default `"bottom-right"`. */
  readonly position?: "bottom-right" | "bottom-left";
  /** Shows the floating launcher. `false` to open it only from your own `LoomWidgetTrigger`s. */
  readonly launcher?: boolean;
  /** The launcher's icon. */
  readonly icon?: ReactNode;
  /** Keyboard shortcut that toggles it, like `"mod+j"`. */
  readonly shortcut?: string;
  readonly controller?: LoomWidgetController;
  readonly open?: boolean;
  readonly defaultOpen?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
}

/**
 * The agent in a floating window above the page, opened from a launcher in the corner. It stays
 * open while people use the page behind it, keeps its conversation while closed, and becomes a
 * sheet on small touch screens.
 */
export function LoomWidget({
  position = "bottom-right",
  launcher = true,
  icon,
  shortcut,
  controller: given,
  open,
  defaultOpen,
  onOpenChange,
  className,
  ...thread
}: LoomWidgetProps) {
  const [own] = useState(createLoomWidgetController);
  const controller = given ?? own;
  const input = useRef<HTMLTextAreaElement>(null);
  const [isOpen, setIsOpen] = useState(open ?? defaultOpen ?? false);
  const labels = { ...defaultLabels, ...thread.labels };
  const left = position === "bottom-left";

  return (
    <Popover
      controller={controller}
      open={open}
      defaultOpen={defaultOpen}
      modal={false}
      presentation="auto"
      onOpenChange={(next, details) => {
        if (!next && KEEP_OPEN.has(details.reason)) return details.cancel();
        setIsOpen(next);
        onOpenChange?.(next);
      }}
    >
      {launcher ? (
        <PopoverTrigger
          shortcut={shortcut}
          aria-label={isOpen ? labels.close : labels.open}
          className={cx(
            "fixed bottom-5 z-50 inline-grid size-13 place-items-center rounded-full bg-loom-accent text-loom-accent-fg shadow-loom",
            "transition-[scale,background-color] duration-200 ease-loom hover:scale-105 hover:bg-loom-accent/90 active:scale-95",
            "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-loom-ring",
            left ? "left-5" : "right-5",
          )}
        >
          {isOpen ? <X aria-hidden className="size-5.5" /> : (icon ?? <MessageCircle aria-hidden className="size-5.5" />)}
        </PopoverTrigger>
      ) : null}
      <PopoverContent
        keepMounted
        side="top"
        align={left ? "start" : "end"}
        sideOffset={12}
        collisionPadding={16}
        initialFocus={() => input.current}
        className={cx(
          "z-50 flex h-[min(680px,calc(100dvh-7rem))] w-[min(420px,calc(100vw-2rem))] flex-col overflow-hidden rounded-loom border border-loom-border bg-loom-bg shadow-loom outline-none",
          "origin-(--transform-origin) transition-[opacity,scale,translate] duration-200 ease-loom",
          "data-starting-style:translate-y-2 data-starting-style:scale-[0.98] data-starting-style:opacity-0",
          "data-ending-style:translate-y-2 data-ending-style:scale-[0.98] data-ending-style:opacity-0",
          "data-[presentation=sheet]:h-[85dvh] data-[presentation=sheet]:w-full data-[presentation=sheet]:rounded-b-none",
          className,
        )}
      >
        <LoomThread {...thread} inputRef={input} onClose={() => controller.close()} />
      </PopoverContent>
    </Popover>
  );
}
