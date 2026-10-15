"use client";

import { getToolName, isToolUIPart } from "ai";
import { useState } from "react";
import { useAgent } from "useloom/react";

export function AskLoom() {
  const { messages, sendMessage, status, newThread } = useAgent("ask", {
    persist: false,
  });
  const [input, setInput] = useState("");
  const busy = status === "submitted" || status === "streaming";

  return (
    <div className="rounded-xl border border-border p-4">
      {messages.map((m) => (
        <div key={m.id} className="py-2 text-sm">
          <span className="text-muted">
            {m.role === "user" ? "You" : "Loom"}:{" "}
          </span>
          {m.parts.map((p, i) =>
            p.type === "text" ? (
              <span key={i} className="whitespace-pre-wrap">
                {p.text}
              </span>
            ) : isToolUIPart(p) ? (
              <span key={i} className="text-muted">
                {" "}
                (reading {getToolName(p)}){" "}
              </span>
            ) : null,
          )}
        </div>
      ))}
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (input.trim()) sendMessage({ text: input });
          setInput("");
        }}
      >
        <input
          className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="How do I require approval for a tool?"
          disabled={busy}
        />
        <button
          className="rounded-md bg-accent px-3 text-sm text-accent-foreground"
          disabled={busy}
        >
          Ask
        </button>
        <button
          type="button"
          className="text-sm text-muted"
          onClick={newThread}
        >
          Clear
        </button>
      </form>
    </div>
  );
}
