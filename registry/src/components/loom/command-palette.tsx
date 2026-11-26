"use client";

import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@ui-sdk/react/command";
import { createDialogController, Dialog, DialogBackdrop, DialogContent, DialogTitle, DialogTrigger } from "@ui-sdk/react/dialog";
import { Search } from "lucide-react";
import { useState } from "react";

import { useLoom } from "@/lib/loom/context";
import type { LoomCommand } from "@/lib/loom/types";
import { cx, optionClass } from "@/lib/loom/utils";

/** Creates a controller to share between a `LoomCommandPalette` and buttons of your own. */
export const createLoomCommandPaletteController = () => createDialogController();

export type LoomCommandPaletteController = ReturnType<typeof createLoomCommandPaletteController>;

/** A button of your own that opens the palette it shares a controller with. Takes `shortcut`, like `"mod+k"`. */
export const LoomCommandPaletteTrigger = DialogTrigger;

export interface LoomCommandPaletteProps {
  /** The same commands the composer offers after `/`. */
  readonly commands: readonly LoomCommand[];
  /**
   * Runs for a chosen command the palette can't finish on its own: one without `run`, or one that
   * asks for a required argument. The thread puts `/name ` in the composer.
   */
  readonly onPick: (command: LoomCommand) => void;
  readonly controller?: LoomCommandPaletteController;
}

/**
 * Every slash command in a searchable dialog, for people who don't know what to type after `/`.
 * Commands with `run` run at once; the rest go to `onPick`.
 */
export function LoomCommandPalette({ commands, onPick, controller: given }: LoomCommandPaletteProps) {
  const { labels } = useLoom();
  const [own] = useState(createLoomCommandPaletteController);
  const controller = given ?? own;

  return (
    <Dialog controller={controller}>
      <DialogBackdrop className="fixed inset-0 z-50 bg-loom-fg/20 transition-opacity duration-150 ease-loom data-starting-style:opacity-0 data-ending-style:opacity-0" />
      <DialogContent
        className={cx(
          "fixed top-[15vh] left-1/2 z-50 flex max-h-[60vh] w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 flex-col overflow-hidden rounded-loom border border-loom-border bg-loom-surface text-loom-fg shadow-loom outline-none",
          "transition-[opacity,scale] duration-150 ease-loom data-starting-style:scale-[0.98] data-starting-style:opacity-0 data-ending-style:scale-[0.98] data-ending-style:opacity-0",
        )}
      >
        <DialogTitle className="sr-only">{labels.commands}</DialogTitle>
        <Command
          className="flex min-h-0 flex-col"
          onAction={(name) => {
            const command = commands.find((c) => c.name === name);
            if (!command) return;
            controller.close();
            if (command.run && !command.arguments?.some((arg) => arg.required)) void command.run({});
            else onPick(command);
          }}
        >
          <div className="flex items-center gap-2 border-b border-loom-border px-3.5">
            <Search aria-hidden className="size-4 shrink-0 text-loom-muted" />
            <CommandInput aria-label={labels.searchCommands} placeholder={labels.searchCommands} className="h-11 w-full bg-transparent text-sm outline-none placeholder:text-loom-muted" />
          </div>
          <CommandEmpty className="px-3.5 py-6 text-center text-sm text-loom-muted">{labels.noMatches}</CommandEmpty>
          <CommandList className="flex min-h-0 flex-col overflow-y-auto p-1.5 text-sm">
            {commands.map((command) => (
              <CommandItem
                key={command.name}
                value={command.name}
                label={command.name}
                keywords={command.description ? [command.description] : undefined}
                className={cx(optionClass, "flex-col items-start gap-0")}
              >
                <span className="font-mono text-[0.8125rem]">/{command.name}</span>
                {command.description ? <span className="w-full truncate text-xs text-loom-muted">{command.description}</span> : null}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
