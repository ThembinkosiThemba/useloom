"use client";

import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio";
import { CircleCheck, CircleX, ExternalLink, KeyRound, ShieldQuestion } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";

import { useLoom } from "@/lib/loom/context";
import type { LoomAnswer, LoomInteraction, LoomInteractionOption } from "@/lib/loom/types";
import { cx } from "@/lib/loom/utils";

export interface LoomInteractionCardProps {
  readonly interaction: LoomInteraction;
  /** Drops the card's own frame, for use inside another card such as a tool call's. */
  readonly bare?: boolean;
  readonly className?: string;
}

/**
 * Something the agent asked a person: approve a call, pick an option, write an answer, sign in.
 * Kinds this version doesn't know still render from the request's prompt, options, free text and
 * link, so a newer eve never leaves a person unable to answer.
 */
export function LoomInteractionCard({ interaction, bare = false, className }: LoomInteractionCardProps) {
  const { request, status } = interaction;
  const open = status === "open";

  return (
    <section
      data-slot="loom-interaction"
      data-kind={request.kind}
      data-status={status}
      aria-label={request.title ?? request.prompt}
      className={cx(
        "flex flex-col gap-3 text-sm",
        !bare && "rounded-loom border bg-loom-surface p-3.5",
        !bare && (open ? "border-loom-accent/40 shadow-loom" : "border-loom-border"),
        className,
      )}
    >
      <header className="flex items-start gap-2.5">
        <KindIcon kind={request.kind} />
        <div className="min-w-0 flex-1">
          {request.title ? <p className="font-medium text-loom-fg">{request.title}</p> : null}
          <p className={cx("leading-relaxed", request.title ? "text-loom-muted" : "text-loom-fg")}>{request.prompt}</p>
        </div>
      </header>
      {open ? <OpenBody interaction={interaction} /> : <Settled interaction={interaction} />}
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
      <div className="flex flex-col gap-3 pl-7">
        {signIn.instructions ? <p className="text-loom-muted">{signIn.instructions}</p> : null}
        {signIn.userCode ? (
          <div className="flex flex-col gap-1">
            <span className="text-xs text-loom-muted">{labels.signInCode}</span>
            <code className="self-start rounded-loom-sm bg-loom-subtle px-2.5 py-1.5 font-mono text-base tracking-[0.2em] text-loom-fg select-all">
              {signIn.userCode}
            </code>
          </div>
        ) : null}
        {signIn.url ? (
          <a href={signIn.url} target="_blank" rel="noreferrer" className={buttonClass("primary")}>
            {labels.signIn}
            {signIn.displayName ? ` · ${signIn.displayName}` : null}
            <ExternalLink aria-hidden className="size-3.5" />
          </a>
        ) : null}
      </div>
    );
  }

  const options = request.options ?? [];
  const select = request.display === "select" || (options.length > 3 && request.display !== "confirmation");

  return (
    <div className="flex flex-col gap-3 pl-7">
      {request.link ? (
        <a href={request.link.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 self-start text-loom-accent underline underline-offset-2">
          {request.link.label ?? labels.openLink}
          <ExternalLink aria-hidden className="size-3.5" />
        </a>
      ) : null}
      {options.length > 0 && select ? (
        <SelectOptions options={options} initial={request.initialOptionId} disabled={disabled} onSubmit={(optionId) => answer({ optionId })} />
      ) : options.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              disabled={disabled}
              title={option.description}
              onClick={() => answer({ optionId: option.id })}
              className={buttonClass(option.style === "danger" ? "danger" : option.style === "primary" ? "primary" : "default")}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
      {request.allowFreeform || (options.length === 0 && !request.link) ? (
        <FreeText disabled={disabled} onSubmit={(text) => answer({ text })} />
      ) : null}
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
      <RadioGroup<string> value={value} onValueChange={setValue} disabled={disabled} loop className="flex flex-col gap-1">
        {options.map((option) => (
          <label
            key={option.id}
            className="flex cursor-pointer items-start gap-2.5 rounded-loom-sm px-2 py-1.5 transition-colors duration-150 ease-loom hover:bg-loom-subtle has-data-checked:bg-loom-accent-soft"
          >
            <Radio
              value={option.id}
              className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border border-loom-border bg-loom-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-loom-ring data-checked:border-loom-accent"
            >
              <RadioIndicator className="size-2 rounded-full bg-loom-accent" />
            </Radio>
            <span className="flex flex-col">
              <span className="text-loom-fg">{option.label}</span>
              {option.description ? <span className="text-xs text-loom-muted">{option.description}</span> : null}
            </span>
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
    <form onSubmit={submit} className="flex gap-2">
      <input
        value={text}
        onChange={(event) => setText(event.target.value)}
        disabled={disabled}
        placeholder={labels.answerPlaceholder}
        aria-label={labels.answerPlaceholder}
        className="min-w-0 flex-1 rounded-loom-sm border border-loom-border bg-loom-bg px-2.5 py-1.5 text-loom-fg outline-none placeholder:text-loom-muted focus-visible:border-loom-accent focus-visible:ring-2 focus-visible:ring-loom-ring/25"
      />
      <button type="submit" disabled={disabled || !text.trim()} className={buttonClass("primary")}>
        {labels.submit}
      </button>
    </form>
  );
}

function Settled({ interaction }: { readonly interaction: LoomInteraction }) {
  const { labels } = useLoom();
  const { outcome, answer, request } = interaction;
  const chosen = request.options?.find((option) => option.id === answer?.optionId)?.label;
  const good = outcome === "accepted";
  return (
    <p className="flex items-center gap-1.5 pl-7 text-loom-muted">
      {good ? <CircleCheck aria-hidden className="size-3.5 text-loom-success" /> : <CircleX aria-hidden className="size-3.5 text-loom-muted" />}
      <span>{(outcome && labels.outcomes[outcome]) ?? outcome}</span>
      {chosen || answer?.text ? <span className="text-loom-fg">· {chosen ?? answer?.text}</span> : null}
    </p>
  );
}

function KindIcon({ kind }: { readonly kind: string }): ReactNode {
  const className = "mt-0.5 size-4.5 shrink-0 text-loom-accent";
  if (kind === "sign-in") return <KeyRound aria-hidden className={className} />;
  return <ShieldQuestion aria-hidden className={className} />;
}

/** Shared button look, so every card's actions match. */
export function buttonClass(variant: "primary" | "danger" | "default"): string {
  return cx(
    "inline-flex h-8 items-center justify-center gap-1.5 rounded-loom-sm px-3 text-sm font-medium",
    "transition-[background-color,color,opacity] duration-150 ease-loom",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-loom-ring disabled:pointer-events-none disabled:opacity-50",
    variant === "primary" && "bg-loom-accent text-loom-accent-fg hover:bg-loom-accent/90",
    variant === "danger" && "bg-loom-danger-soft text-loom-danger hover:bg-loom-danger hover:text-loom-accent-fg",
    variant === "default" && "border border-loom-border bg-loom-surface text-loom-fg hover:bg-loom-subtle",
  );
}
