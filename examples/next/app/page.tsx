"use client";

import { getToolName, isToolUIPart } from "ai";
import { useState } from "react";
import { useAgent } from "useloom/react";

const AGENTS = [
  { name: "support", label: "Support (Anthropic)", hint: 'Try "Where is order A-1001?"' },
  { name: "concierge", label: "Concierge (Google)", hint: 'Try "What time is it in Tokyo?"' },
];

export default function Page() {
  const [active, setActive] = useState(AGENTS[0]);

  return (
    <main>
      <nav>
        {AGENTS.map((agent) => (
          <button
            key={agent.name}
            aria-pressed={agent.name === active.name}
            onClick={() => setActive(agent)}
          >
            {agent.label}
          </button>
        ))}
      </nav>
      {/* Keyed so each agent keeps its own thread. */}
      <Chat key={active.name} name={active.name} hint={active.hint} />
    </main>
  );
}

function Chat({ name, hint }: { name: string; hint: string }) {
  const { messages, sendMessage, status, error, newThread, isLoadingHistory, approve, deny, usage } =
    useAgent(name);
  const [input, setInput] = useState("");
  const busy = status === "submitted" || status === "streaming";

  return (
    <section>
      {messages.map((message) => (
        <div key={message.id} className="message">
          <div className="role">{message.role}</div>
          {message.parts.map((part, i) => {
            if (part.type === "text") return <span key={i}>{part.text}</span>;
            if (isToolUIPart(part)) {
              return (
                <div key={i} className="tool">
                  {getToolName(part)}({JSON.stringify(part.input ?? {})}) → {part.state}
                  {part.state === "output-available" && <div>{JSON.stringify(part.output)}</div>}
                  {part.state === "approval-requested" && !part.approval.isAutomatic && (
                    <div>
                      <button type="button" onClick={() => approve(part.approval.id)}>
                        Approve
                      </button>{" "}
                      <button type="button" onClick={() => deny(part.approval.id)}>
                        Deny
                      </button>
                    </div>
                  )}
                </div>
              );
            }
            return null;
          })}
          {message.metadata?.usage?.totalTokens !== undefined && (
            <div className="role">{message.metadata.usage.totalTokens} tokens</div>
          )}
        </div>
      ))}

      {isLoadingHistory && <p className="role">Loading conversation…</p>}

      {usage.totalTokens > 0 && <p className="role">This conversation: {usage.totalTokens} tokens</p>}

      {error && <p className="error">Something went wrong. Check the server logs.</p>}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!input.trim()) return;
          sendMessage({ text: input });
          setInput("");
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={hint}
          disabled={busy}
        />
        <button type="submit" disabled={busy}>
          Send
        </button>
        <button type="button" onClick={newThread} disabled={busy}>
          New chat
        </button>
      </form>
    </section>
  );
}
