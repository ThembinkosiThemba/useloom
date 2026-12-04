import type { LoomMessage } from "@/lib/loom/types";

/** Joins class names, skipping falsy values. */
export function cx(...classes: readonly (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

/** "lookupOrder", "lookup_order" and "lookup-order" all read "Lookup order". */
export function humanize(name: string): string {
  const words = name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Pretty-prints a tool's input or output: strings as they are, anything else as JSON. */
export function formatValue(value: unknown): string {
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value, null, 2) ?? String(value);
  } catch {
    return String(value);
  }
}

/** A floating list: menus, suggestions, pickers. */
export const popupClass = cx(
  "z-50 flex max-h-72 min-w-48 flex-col overflow-y-auto rounded-loom-sm border border-loom-border bg-loom-surface p-1 text-sm text-loom-fg shadow-loom outline-none",
  "origin-(--transform-origin) transition-[opacity,scale] duration-150 ease-loom",
  "data-starting-style:scale-[0.97] data-starting-style:opacity-0 data-ending-style:scale-[0.97] data-ending-style:opacity-0",
);

/** A row in a `popupClass` list, highlighted by keyboard or pointer. */
export const optionClass = cx(
  "flex cursor-default items-center gap-2 rounded-[0.3rem] px-2 py-1.5 outline-none select-none",
  "data-highlighted:bg-loom-subtle data-disabled:opacity-40",
);

/** A conversation's title from its first message: its text on one line, cut at a word near `max` characters. */
export function loomTitle(message: LoomMessage, max = 60): string {
  const text = message.parts
    .flatMap((part) => (part.type === "text" ? [part.text] : []))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** Fills `{name}` placeholders in a label. */
export function fill(label: string, values: Readonly<Record<string, string>>): string {
  return label.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}
