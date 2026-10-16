"use client";

import { useState } from "react";
import { AgentInline, AgentPanel, AgentTrigger, AgentWidget } from "useloom/ui";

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
      <header className="topbar">
        <h1>Loom example</h1>
        {/* The agent's opener lives wherever your product wants it: here, the page header. */}
        {layout !== "inline" ? <AgentTrigger key={id} agent={agent}>Ask {AGENTS[agent].title}</AgentTrigger> : null}
      </header>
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
            ? "Open the panel from the button in the header (or ⌘K / Ctrl+K). It docks on the right and pushes this page aside."
            : "Open the agent from the button in the header. Its window appears under it."}
        </p>
      )}
      {layout === "panel" ? <AgentPanel key={id} {...props} mode="push" launcher={false} defaultOpen /> : null}
      {layout === "widget" ? <AgentWidget key={id} {...props} launcher={false} position="top-right" defaultOpen /> : null}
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
