"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  LoomActivity,
  LoomAnswer,
  LoomChat,
  LoomMessage,
  LoomMessageInput,
  LoomPart,
  LoomToolPart,
} from "@/lib/loom/types";

// A scripted conversation for the landing page: the same LoomChat shape `useLoomEve` returns,
// driven from timers instead of an agent, so the real kit components render it.

const ORDER = { id: "4182", item: "Linen shirt, size M", total: "$48.00", status: "delivered", carrier: "UPS" };

const approval = {
  interactionId: "approve-refund",
  status: "open",
  request: {
    kind: "approval",
    title: "Refund $48.00 to the original card?",
    prompt: "Refunds can't be undone.",
    options: [
      { id: "approve", label: "Approve", style: "primary" },
      { id: "deny", label: "Deny", style: "default" },
    ],
    display: "confirmation",
  },
} as const;

function start(): LoomMessage[] {
  return [
    {
      id: "u1",
      role: "user",
      parts: [{ type: "text", text: "Order #4182 arrived torn. Can I get a refund?" }],
      metadata: { status: "complete" },
    },
    {
      id: "a1",
      role: "assistant",
      metadata: { status: "streaming" },
      parts: [
        { type: "reasoning", text: "Look up the order first, confirm it was delivered, then refund it to the original payment method. Refunds need approval.", state: "done" },
        {
          type: "tool",
          callId: "c1",
          kind: "tool",
          name: "lookup_order",
          label: "Look up order #4182",
          state: "completed",
          input: { orderId: ORDER.id },
          output: ORDER,
        },
        { type: "text", text: `Sorry about that. I found **order #${ORDER.id}**: a ${ORDER.item}, delivered by ${ORDER.carrier}. I can refund the full **${ORDER.total}**.`, state: "done" },
        {
          type: "tool",
          callId: "c2",
          kind: "tool",
          name: "refund_order",
          label: "Refund order #4182",
          state: "approval",
          input: { orderId: ORDER.id, amount: 48, reason: "Arrived damaged" },
          interaction: approval,
        },
      ],
    },
  ];
}

const APPROVED_REPLY = `Done. **${ORDER.total}** is on its way back to your card ending 4242; it usually shows within 3–5 business days.

You don't need to send the shirt back. Anything else?`;

const DENIED_REPLY = "No problem, I haven't refunded anything. I can send a replacement instead, if you'd like.";

const FREE_REPLY = `This is a live preview of the kit with a scripted agent, so it can't really help with that.

In your app, \`useLoomEve()\` connects these same components to your **eve** agent: replies stream in, tools show their progress, and approvals wait for you just like the one above.`;

export function useDemoChat(): LoomChat {
  const [messages, setMessages] = useState<LoomMessage[]>(start);
  const [activity, setActivity] = useState<LoomActivity>({ kind: "waiting-on-interaction", interactions: [approval] });
  const [busy, setBusy] = useState(false);
  const timers = useRef<number[]>([]);

  const clear = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  }, []);
  useEffect(() => clear, [clear]);
  const later = useCallback((ms: number, run: () => void) => {
    timers.current.push(window.setTimeout(run, ms));
  }, []);

  // Changes the last assistant message's parts.
  const editLast = useCallback((edit: (parts: readonly LoomPart[]) => readonly LoomPart[], status?: "streaming" | "complete") => {
    setMessages((all) => {
      const index = all.findLastIndex((m) => m.role === "assistant");
      if (index < 0) return all;
      const message = all[index];
      const next = { ...message, parts: edit(message.parts), metadata: { ...message.metadata, status: status ?? message.metadata?.status } };
      return [...all.slice(0, index), next, ...all.slice(index + 1)];
    });
  }, []);

  // Streams `text` into a new text part on the last assistant message, a few words at a time.
  const stream = useCallback(
    (text: string, delay = 0) => {
      const words = text.split(/(?<=\s)/);
      later(delay, () => {
        setActivity({ kind: "idle" });
        editLast((parts) => [...parts, { type: "text", text: "", state: "streaming" }], "streaming");
      });
      words.forEach((_, i) => {
        later(delay + 40 + i * 35, () => {
          const done = i === words.length - 1;
          editLast(
            (parts) => {
              const last = parts.at(-1);
              if (last?.type !== "text") return parts;
              return [...parts.slice(0, -1), { ...last, text: words.slice(0, i + 1).join(""), state: done ? "done" : "streaming" }];
            },
            done ? "complete" : "streaming",
          );
          if (done) setBusy(false);
        });
      });
    },
    [editLast, later],
  );

  const setRefund = useCallback(
    (update: Partial<LoomToolPart>) =>
      editLast((parts) => parts.map((p) => (p.type === "tool" && p.callId === "c2" ? ({ ...p, ...update } as LoomToolPart) : p))),
    [editLast],
  );

  const respond = useCallback(
    async (answers: readonly LoomAnswer[]) => {
      const answer = answers.find((a) => a.interactionId === approval.interactionId);
      if (!answer) return;
      const approved = answer.optionId === "approve";
      setBusy(true);
      setRefund({
        state: approved ? "running" : "rejected",
        interaction: { ...approval, status: "settled", outcome: "accepted", answer: { optionId: answer.optionId } },
      });
      if (approved) {
        setActivity({ kind: "calling", names: ["refund_order"] });
        later(1100, () => setRefund({ state: "completed", output: { refundId: "re_9Kx2", amount: ORDER.total, status: "succeeded" } }));
        stream(APPROVED_REPLY, 1300);
      } else {
        setActivity({ kind: "thinking" });
        stream(DENIED_REPLY, 500);
      }
    },
    [later, setRefund, stream],
  );

  const send = useCallback(
    async (input: LoomMessageInput) => {
      const text = typeof input === "string" ? input : input.flatMap((p) => (p.type === "text" ? [p.text] : [])).join("\n");
      const files = typeof input === "string" ? [] : input.filter((p) => p.type === "file");
      const id = String(Date.now());
      setMessages((all) => [
        ...all,
        {
          id: `u${id}`,
          role: "user",
          metadata: { status: "complete" },
          parts: [
            ...files.map((f) => ({ type: "file" as const, mediaType: f.mediaType, filename: f.filename })),
            ...(text ? [{ type: "text" as const, text }] : []),
          ],
        },
        { id: `a${id}`, role: "assistant", parts: [], metadata: { status: "streaming" } },
      ]);
      setBusy(true);
      setActivity({ kind: "thinking" });
      stream(FREE_REPLY, 900);
    },
    [stream],
  );

  const cancel = useCallback(async () => {
    clear();
    setBusy(false);
    setActivity({ kind: "idle" });
    editLast((parts) => parts.map((p) => (p.type === "text" && p.state === "streaming" ? { ...p, state: "done" } : p)), "complete");
  }, [clear, editLast]);

  const newSession = useCallback(() => {
    clear();
    setBusy(false);
    setMessages(start());
    setActivity({ kind: "waiting-on-interaction", interactions: [approval] });
  }, [clear]);

  return useMemo(
    () => ({
      messages,
      status: busy ? "busy" : "idle",
      activity,
      error: undefined,
      canCancel: busy,
      send,
      respond,
      cancel,
      newSession,
    }),
    [messages, busy, activity, send, respond, cancel, newSession],
  );
}
