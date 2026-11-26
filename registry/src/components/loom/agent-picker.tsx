"use client";

import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxList,
  ComboboxTrigger,
  ComboboxValue,
} from "@ui-sdk/react/combobox";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { useState } from "react";

import { useLoom } from "@/lib/loom/context";
import type { LoomAgentOption } from "@/lib/loom/types";
import { cx, optionClass, popupClass } from "@/lib/loom/utils";

export interface LoomAgentPickerProps {
  /** The agents to choose from. Your app decides the list. */
  readonly agents: readonly LoomAgentOption[];
  /** The id of the agent the thread talks to. */
  readonly value: string;
  readonly onValueChange: (id: string) => void;
  readonly className?: string;
}

/**
 * Chooses which agent the thread talks to: a button showing the current one that opens a
 * searchable list. Put it in a thread's `title` or `actions`.
 *
 * @example
 * const [agent, setAgent] = useState("support");
 * const chat = useLoomEve({ agent });
 * <LoomThread chat={chat} title={<LoomAgentPicker agents={agents} value={agent} onValueChange={setAgent} />} />
 */
export function LoomAgentPicker({ agents, value, onValueChange, className }: LoomAgentPickerProps) {
  const { labels } = useLoom();
  const [button, setButton] = useState<HTMLButtonElement | null>(null);
  const [query, setQuery] = useState("");
  const nameOf = (id: string) => agents.find((agent) => agent.id === id)?.name ?? id;

  return (
    <Combobox<string>
      value={value}
      onValueChange={(next) => next !== null && next !== value && onValueChange(next)}
      itemToLabel={nameOf}
      query={query}
      onQueryChange={setQuery}
      onOpenChange={(open) => open && setQuery("")}
      onOpenChangeComplete={(open) => !open && button?.focus()}
    >
      <ComboboxTrigger
        ref={setButton}
        aria-label={labels.chooseAgent}
        className={cx(
          "inline-flex h-8 max-w-full min-w-0 items-center gap-1.5 rounded-loom-sm px-2 text-sm font-medium text-loom-fg transition-colors duration-150 ease-loom",
          "hover:bg-loom-subtle focus-visible:outline-2 focus-visible:outline-loom-ring data-open:bg-loom-subtle",
          className,
        )}
      >
        <span className="truncate">
          <ComboboxValue>{(state) => state.label || labels.chooseAgent}</ComboboxValue>
        </span>
        <ChevronsUpDown aria-hidden className="size-3.5 shrink-0 text-loom-muted" />
      </ComboboxTrigger>
      <ComboboxContent anchor={button} side="bottom" align="start" sideOffset={4} className={cx(popupClass, "w-72 p-0")}>
        <div className="flex items-center gap-2 border-b border-loom-border px-3">
          <Search aria-hidden className="size-3.5 shrink-0 text-loom-muted" />
          <ComboboxInput
            autoFocus
            aria-label={labels.searchAgents}
            placeholder={labels.searchAgents}
            className="h-9 w-full bg-transparent text-sm outline-none placeholder:text-loom-muted"
          />
        </div>
        <ComboboxEmpty className="px-3 py-2 text-loom-muted">{labels.noMatches}</ComboboxEmpty>
        <ComboboxList className="flex flex-col p-1">
          {agents.map((agent) => (
            <ComboboxItem
              key={agent.id}
              value={agent.id}
              label={agent.name}
              keywords={agent.description ? [agent.description] : undefined}
              className={cx(optionClass, "items-start")}
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate">{agent.name}</span>
                {agent.description ? <span className="truncate text-xs text-loom-muted">{agent.description}</span> : null}
              </span>
              <ComboboxItemIndicator className="mt-0.5">
                <Check aria-hidden className="size-3.5" />
              </ComboboxItemIndicator>
            </ComboboxItem>
          ))}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
