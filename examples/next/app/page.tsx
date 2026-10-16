"use client";

import { useState } from "react";
import { AgentInline, AgentPanel, AgentWidget } from "useloom/ui";

const AGENTS = {
  support: {
    title: "Acme support",
    suggestions: ["Where is order A-1001?", "Refund order A-1003, it arrived broken"],
  },
  concierge: {
    title: "Concierge",
    suggestions: ["What time is it in Tokyo?", "Is it morning in Johannesburg?"],
  },
} as const;

type AgentName = keyof typeof AGENTS;
type Layout = "inline" | "panel" | "widget";

export default function Page() {
  const [agent, setAgent] = useState<AgentName>("support");
  const [layout, setLayout] = useState<Layout>("inline");
  // Keyed so switching agent or layout starts each one fresh with its own saved thread.
  const id = `${agent}-${layout}`;
  const props = { agent, ...AGENTS[agent] };

  return (
    <main>
      <h1>Loom example</h1>
      <p className="muted">
        Two agents (support on Anthropic, concierge on Google), shown in each of Loom&apos;s layouts.
      </p>

      <div className="controls">
        <Choice label="Agent" value={agent} options={["support", "concierge"]} onChange={setAgent} />
        <Choice label="Layout" value={layout} options={["inline", "panel", "widget"]} onChange={setLayout} />
      </div>

      {layout === "inline" ? (
        <div className="inline-frame">
          <AgentInline key={id} {...props} />
        </div>
      ) : (
        <p className="muted">
          {layout === "panel"
            ? "The panel is docked on the right and pushes this page aside. ⌘K / Ctrl+K toggles it."
            : "The widget's launcher is in the bottom-right corner."}
        </p>
      )}
      {layout === "panel" ? <AgentPanel key={id} {...props} mode="push" defaultOpen /> : null}
      {layout === "widget" ? <AgentWidget key={id} {...props} defaultOpen /> : null}
    </main>
  );
}

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend>{label}</legend>
      {options.map((option) => (
        <button key={option} type="button" aria-pressed={option === value} onClick={() => onChange(option)}>
          {option}
        </button>
      ))}
    </fieldset>
  );
}
