"use client";

import { createRovingFocus, definePrimitive } from "@ui-sdk/core";
import { createMenuController, type MenuController } from "@ui-sdk/react/menu";
import { createParts } from "@ui-sdk/react/primitive";
import { ArrowDown } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { LoomMessageView } from "@/components/loom/message";
import { useLoom } from "@/lib/loom/context";
import type { LoomMessage } from "@/lib/loom/types";
import { cx } from "@/lib/loom/utils";

/** How close to the bottom, in pixels, still counts as reading the latest. */
const STICK_THRESHOLD = 64;

/**
 * One Tab stop for the conversation: ↑ and ↓ move between messages, Home and End jump to the
 * first and last. Keys pressed inside a message's own controls are left to them.
 */
const messageFocus = definePrimitive({
  name: "loom-message-focus",
  state: () => ({ focused: null as string | null }),
  api: (context) => ({ roving: createRovingFocus(context, { slot: "item", key: "focused" }) }),
  slots: (slot) => ({
    root: slot({}),
    item: slot<{ value: string }>({
      props: { value: "string" },
      attrs: (state, part) => ({ tabindex: part.api.roving.tabIndex(state, part) }),
      on: {
        keydown: (event, { el, api }) => {
          if (el && event.target === el) api.roving.keydown(event, el);
        },
      },
      bind: (el, part) => part.api.roving.bind(el, part),
    }),
  }),
});

const { Root: FocusGroup, Item: FocusItem } = createParts(messageFocus, { root: "div", item: "div" });

export interface LoomMessageListProps {
  readonly messages: readonly LoomMessage[];
  /** Shown when there are no messages yet. */
  readonly empty?: ReactNode;
  /** Shown after the last message, e.g. an activity line or an error. */
  readonly footer?: ReactNode;
  readonly className?: string;
}

/**
 * The conversation, scrolling on its own. It follows new content while the reader is at the
 * bottom, stays put once they scroll up, and offers a way back down.
 */
export function LoomMessageList({ messages, empty, footer, className }: LoomMessageListProps) {
  const { labels } = useLoom();
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const stuck = useRef(true);
  const [away, setAway] = useState(false);
  // Enter on a focused message opens its actions menu.
  const menus = useRef(new Map<string, MenuController>());
  const menuFor = (id: string) => {
    let menu = menus.current.get(id);
    if (!menu) menus.current.set(id, (menu = createMenuController()));
    return menu;
  };

  // Content grows while replies stream, without any new message: watch its size, not the data.
  useEffect(() => {
    const el = scroller.current;
    const inner = content.current;
    if (!el || !inner) return;
    const follow = () => {
      if (stuck.current) el.scrollTop = el.scrollHeight;
    };
    follow();
    const observer = new ResizeObserver(follow);
    observer.observe(inner);
    return () => observer.disconnect();
  }, []);

  // Sending a message always brings the reader back to the bottom.
  const last = messages.at(-1);
  useEffect(() => {
    if (last?.role !== "user") return;
    stuck.current = true;
    setAway(false);
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [last?.id, last?.role]);

  return (
    <div className={cx("relative min-h-0 flex-1", className)}>
      <div
        ref={scroller}
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        className="h-full overflow-y-auto overscroll-contain"
        onScroll={(event) => {
          const el = event.currentTarget;
          const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < STICK_THRESHOLD;
          stuck.current = atBottom;
          setAway(!atBottom);
        }}
      >
        <FocusGroup ref={content} className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6">
          {messages.length === 0
            ? empty
            : messages.map((message) => (
                <FocusItem
                  key={message.id}
                  value={message.id}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter" || event.target !== event.currentTarget) return;
                    event.preventDefault();
                    void menuFor(message.id).open({ focus: "first" });
                  }}
                  className="group/item -m-1.5 rounded-loom p-1.5 outline-none focus-visible:ring-2 focus-visible:ring-loom-ring/40"
                >
                  <LoomMessageView message={message} actions={menuFor(message.id)} />
                </FocusItem>
              ))}
          {footer}
        </FocusGroup>
      </div>
      <button
        type="button"
        aria-label={labels.jumpToLatest}
        title={labels.jumpToLatest}
        tabIndex={away ? 0 : -1}
        aria-hidden={!away}
        onClick={() => {
          stuck.current = true;
          scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
        }}
        className={cx(
          "absolute bottom-3 left-1/2 inline-grid size-8 -translate-x-1/2 place-items-center rounded-full border border-loom-border bg-loom-surface text-loom-fg shadow-loom",
          "transition-[opacity,translate] duration-200 ease-loom focus-visible:outline-2 focus-visible:outline-loom-ring",
          away ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0",
        )}
      >
        <ArrowDown aria-hidden className="size-4" />
      </button>
    </div>
  );
}
