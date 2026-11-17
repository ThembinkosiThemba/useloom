"use client";

import { createDrawerController, Drawer, DrawerContent, DrawerTitle, DrawerTrigger } from "@ui-sdk/react/drawer";
import { PanelRight } from "lucide-react";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";

import { LoomThread, type LoomThreadProps } from "@/components/loom/thread";
import { defaultLabels } from "@/lib/loom/context";
import { cx } from "@/lib/loom/utils";

/** Creates a controller to share between a `LoomPanel` and buttons of your own (`LoomPanelTrigger`). */
export const createLoomPanelController = () => createDrawerController<unknown, string>();

/** Opens and closes a `LoomPanel` from anywhere: `controller.open()`, `controller.close()`. */
export type LoomPanelController = ReturnType<typeof createLoomPanelController>;

/** A button of your own, e.g. in a toolbar, that opens the panel it shares a controller with. */
export const LoomPanelTrigger = DrawerTrigger;

export interface LoomPanelProps extends Omit<LoomThreadProps, "onClose"> {
  /** The edge it docks to, following the writing direction. Default `"end"`. */
  readonly side?: "start" | "end";
  /** Width on screens wide enough for it. Default 420. */
  readonly width?: number;
  /** Shows a floating launcher. Default `false`: open it from a `LoomPanelTrigger` in your UI. */
  readonly launcher?: boolean;
  readonly icon?: ReactNode;
  /** Keyboard shortcut that toggles it, like `"mod+k"`. */
  readonly shortcut?: string;
  readonly controller?: LoomPanelController;
  readonly open?: boolean;
  readonly defaultOpen?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
}

/**
 * The agent docked to the side of the page, beside the product rather than over it: the page
 * stays usable while it's open. On phones it can be swiped away.
 */
export function LoomPanel({
  side = "end",
  width = 420,
  launcher = false,
  icon,
  shortcut,
  controller: given,
  open,
  defaultOpen,
  onOpenChange,
  className,
  ...thread
}: LoomPanelProps) {
  const [own] = useState(createLoomPanelController);
  const controller = given ?? own;
  const input = useRef<HTMLTextAreaElement>(null);
  const labels = { ...defaultLabels, ...thread.labels };

  return (
    <Drawer
      controller={controller}
      side={side}
      modal={false}
      closeOnOutsidePress={false}
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={(next) => onOpenChange?.(next)}
    >
      {launcher ? (
        <DrawerTrigger
          shortcut={shortcut}
          aria-label={labels.open}
          className={cx(
            "fixed bottom-5 z-40 inline-grid size-13 place-items-center rounded-full bg-loom-accent text-loom-accent-fg shadow-loom",
            "transition-[scale,background-color] duration-200 ease-loom hover:scale-105 hover:bg-loom-accent/90 active:scale-95",
            "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-loom-ring",
            side === "start" ? "left-5" : "right-5",
          )}
        >
          {icon ?? <PanelRight aria-hidden className="size-5.5" />}
        </DrawerTrigger>
      ) : null}
      <DrawerContent
        keepMounted
        initialFocus={() => input.current}
        style={{ "--loom-panel-width": `${width}px` } as CSSProperties}
        className={cx(
          "z-50 flex h-dvh w-[min(var(--loom-panel-width),100vw)] flex-col overflow-hidden bg-loom-bg shadow-loom outline-none",
          side === "start" ? "border-r border-loom-border" : "border-l border-loom-border",
          className,
        )}
      >
        <DrawerTitle className="sr-only">{typeof thread.title === "string" ? thread.title : labels.title}</DrawerTitle>
        <LoomThread {...thread} inputRef={input} onClose={() => controller.close()} />
      </DrawerContent>
    </Drawer>
  );
}
