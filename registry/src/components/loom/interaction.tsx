"use client";

import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import { useState, type FormEvent } from "react";

import { useLoom } from "@/lib/loom/context";
import type { LoomAnswer, LoomInteraction, LoomInteractionOption } from "@/lib/loom/types";
import { cx } from "@/lib/loom/utils";

export interface LoomInteractionCardProps {
  readonly interaction: LoomInteraction;
  /** Leaves out the kind label, for use where the context already says it, like a tool call. */
  readonly bare?: boolean;
  readonly className?: string;
}

/**
 * Something the agent asked a person: approve a call, pick an option, write an answer, sign in.
 * While it waits it sits on a soft surface with a pulsing dot; once answered it folds into one
 * quiet line. Kinds this version doesn't know still render from the request's prompt, options,
 * free text and link, so a newer eve never leaves a person unable to answer.
 */
export function LoomInteractionCard({ interaction, bare = false, className }: LoomInteractionCardProps) {
  const { labels } = useLoom();
  const { request, status } = interaction;

  if (status !== "open") {
    return (
      <section data-slot="loom-interaction" data-kind={request.kind} data-status={status} aria-label={request.title ?? request.prompt} className={className}>
        <Settled interaction={interaction} />
      </section>
    );
  }

  const options = request.options ?? [];
  // A plain yes-or-no reads best as one line: the question, then its answers beside it.
  const inline = request.kind === "approval" && request.display !== "select" && options.length > 0 && options.length <= 3 && !request.allowFreeform && !request.link;

  return (
    <section
      data-slot="loom-interaction"
      data-kind={request.kind}
      data-status={status}
      aria-label={request.title ?? request.prompt}
      className={cx("flex flex-col gap-3 rounded-loom bg-loom-subtle p-4 text-sm", className)}
    >
      {bare ? null : (
        <p className="flex items-center gap-2 font-mono text-[11px] tracking-wider text-loom-muted uppercase">
          <span aria-hidden className="size-[7px] animate-pulse rounded-full bg-loom-warning" />
          {labels.kinds[request.kind] ?? labels.asked}
        </p>
      )}
      <div className={cx("flex flex-col gap-3", inline && "sm:flex-row sm:items-center sm:justify-between sm:gap-6")}>
        <header className="flex min-w-0 flex-col gap-0.5">
          {request.title ? <p className="font-medium text-loom-fg">{request.title}</p> : null}
          <p className={cx("leading-relaxed text-pretty", request.title ? "text-loom-muted" : "text-loom-fg")}>{request.prompt}</p>
        </header>
        <OpenBody interaction={interaction} />
      </div>
    </section>
  );
}

function OpenBody({ interaction }: { readonly interaction: LoomInteraction }) {
  const { labels, respond } = useLoom();
  const [pending, setPending] = useState(false);
  const { request, interactionId } = interaction;

  const answer = (value: Omit<LoomAnswer, "interactionId">) => {
    if (!respond || pending) return;
    setPending(true);
    respond([{ interactionId, ...value }]).finally(() => setPending(false));
  };
  const disabled = !respond || pending;

  if (request.kind === "sign-in" && request.signIn) {
    const { signIn } = request;
    return (
      <div className="flex flex-col gap-4">
        {signIn.instructions ? <p className="text-loom-muted">{signIn.instructions}</p> : null}
        {signIn.userCode ? <DeviceCode code={signIn.userCode} label={labels.signInCode} /> : null}
        {signIn.url ? (
          <a href={signIn.url} target="_blank" rel="noreferrer" className={cx(buttonClass("primary"), "self-start")}>
            {labels.signIn}
            {signIn.displayName ? ` to ${signIn.displayName}` : null}
            <ArrowUpRight aria-hidden className="size-3.5" />
          </a>
        ) : null}
      </div>
    );
  }

  const options = request.options ?? [];
  const select = request.display === "select" || (options.length > 3 && request.display !== "confirmation");

  return (
    <div className="flex flex-col gap-3">
      {request.link ? (
        <a
          href={request.link.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 self-start text-loom-fg underline decoration-loom-border underline-offset-4 hover:decoration-loom-fg"
        >
          {request.link.label ?? labels.openLink}
          <ArrowUpRight aria-hidden className="size-3.5" />
        </a>
      ) : null}
      {options.length > 0 && select ? (
        <SelectOptions options={options} initial={request.initialOptionId} disabled={disabled} onSubmit={(optionId) => answer({ optionId })} />
      ) : options.length > 0 ? (
        <div className="flex shrink-0 flex-wrap gap-2">
          {options.map((option, index) => (
            <button
              key={option.id}
              type="button"
              disabled={disabled}
              title={option.description}
              onClick={() => answer({ optionId: option.id })}
              className={buttonClass(option.style === "danger" ? "danger" : option.style === "primary" || (index === 0 && !option.style) ? "primary" : "default")}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
      {request.allowFreeform || (options.length === 0 && !request.link) ? <FreeText disabled={disabled} onSubmit={(text) => answer({ text })} /> : null}
    </div>
  );
}

function DeviceCode({ code, label }: { readonly code: string; readonly label: string }) {
  const { labels } = useLoom();
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <span className="font-mono text-[11px] tracking-wider text-loom-muted uppercase">{label}</span>
      <div className="flex items-center gap-2">
        <code className="font-mono text-2xl tracking-[0.18em] text-loom-fg tabular-nums select-all">{code}</code>
        <button
          type="button"
          aria-label={copied ? labels.copied : labels.copy}
          title={copied ? labels.copied : labels.copy}
          onClick={() =>
            void navigator.clipboard.writeText(code).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            })
          }
          className="inline-grid size-7 place-items-center rounded-loom-sm text-loom-muted transition-colors duration-150 hover:bg-loom-subtle hover:text-loom-fg focus-visible:outline-2 focus-visible:outline-loom-ring"
        >
          {copied ? <Check aria-hidden className="size-3.5" /> : <Copy aria-hidden className="size-3.5" />}
        </button>
      </div>
    </div>
  );
}

function SelectOptions({
  options,
  initial,
  disabled,
  onSubmit,
}: {
  readonly options: readonly LoomInteractionOption[];
  readonly initial?: string;
  readonly disabled: boolean;
  readonly onSubmit: (optionId: string) => void;
}) {
  const { labels } = useLoom();
  const [value, setValue] = useState<string | null>(initial ?? null);
  return (
    <div className="flex flex-col gap-3">
      <RadioGroup<string> value={value} onValueChange={setValue} disabled={disabled} loop className="flex flex-col divide-y divide-loom-border">
        {options.map((option) => (
          <label key={option.id} className="group/option flex cursor-pointer items-baseline gap-3 py-2.5">
            <Radio
              value={option.id}
              className="relative top-0.5 grid size-3.5 shrink-0 place-items-center rounded-full border border-loom-muted/60 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-loom-ring data-checked:border-loom-fg"
            >
              <RadioIndicator className="size-1.5 rounded-full bg-loom-fg" />
            </Radio>
            <span className="min-w-0 flex-1 text-loom-fg">{option.label}</span>
            {option.description ? <span className="text-right text-xs text-loom-muted">{option.description}</span> : null}
          </label>
        ))}
      </RadioGroup>
      <button type="button" disabled={disabled || value === null} onClick={() => value && onSubmit(value)} className={cx(buttonClass("primary"), "self-start")}>
        {labels.submit}
      </button>
    </div>
  );
}

function FreeText({ disabled, onSubmit }: { readonly disabled: boolean; readonly onSubmit: (text: string) => void }) {
  const { labels } = useLoom();
  const [text, setText] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const value = text.trim();
    if (value) onSubmit(value);
  };
  return (
    <form onSubmit={submit} className="flex items-center gap-2 border-b border-loom-border focus-within:border-loom-fg">
      <input
        value={text}
        onChange={(event) => setText(event.target.value)}
        disabled={disabled}
        placeholder={labels.answerPlaceholder}
        aria-label={labels.answerPlaceholder}
        className="min-w-0 flex-1 bg-transparent py-2 text-loom-fg outline-none placeholder:text-loom-muted"
      />
      <button type="submit" disabled={disabled || !text.trim()} className="py-2 text-sm font-medium text-loom-fg disabled:opacity-40">
        {labels.submit}
      </button>
    </form>
  );
}

function Settled({ interaction }: { readonly interaction: LoomInteraction }) {
  const { labels } = useLoom();
  const { outcome, answer, request } = interaction;
  const chosen = request.options?.find((option) => option.id === answer?.optionId)?.label;
  return (
    <p className="flex items-center gap-2 font-mono text-xs text-loom-muted">
      <span aria-hidden className={cx("size-1.5 rounded-full", outcome === "accepted" ? "bg-loom-success" : "bg-loom-muted")} />
      <span>{(outcome && labels.outcomes[outcome]) ?? outcome}</span>
      {chosen || answer?.text ? <span className="text-loom-fg">{chosen ?? answer?.text}</span> : null}
    </p>
  );
}

/** Shared button look, so every part's actions match. */
export function buttonClass(variant: "primary" | "danger" | "default"): string {
  return cx(
    "inline-flex h-8 items-center justify-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium",
    "transition-[background-color,color,opacity,scale] duration-150 ease-loom active:scale-[0.97]",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-loom-ring disabled:pointer-events-none disabled:opacity-40",
    variant === "primary" && "bg-loom-accent text-loom-accent-fg hover:opacity-85",
    variant === "danger" && "bg-loom-danger text-loom-accent-fg hover:opacity-85",
    variant === "default" && "bg-loom-bg text-loom-fg shadow-[0_0_0_1px_var(--loom-border)] hover:bg-loom-surface",
  );
}
