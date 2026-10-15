"use client";

import { getToolName, isToolUIPart } from "ai";
import { useState } from "react";
import { useAgent } from "useloom/react";

export default function Page() {
  const { messages, sendMessage, status, error, newThread, isLoadingHistory, approve, deny, usage } =
    useAgent("assistant");
  const [input, setInput] = useState("");
  const busy = status === "submitted" || status === "streaming";

  return (
    <main>
      <h1>assistant</h1>
      <p className="role">
        Edit <code>agents/assistant</code> to change what this agent does.{" "}
        <button type="button" onClick={newThread} disabled={busy}>
          New chat
        </button>
      </p>

      {isLoadingHistory && <p className="role">Loading conversation…</p>}

      {messages.map((message) => (
        <div key={message.id} className="message">
          <div className="role">{message.role}</div>
          {message.parts.map((part, i) => {
            if (part.type === "text") return <span key={i}>{part.text}</span>;
            if (isToolUIPart(part)) {
              return (
                <div key={i} className="tool">
                  {getToolName(part)}({JSON.stringify(part.input ?? {})}) → {part.state}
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
          placeholder='Try "What time is it in Tokyo?"'
          disabled={busy}
        />
        <button type="submit" disabled={busy}>
          Send
        </button>
      </form>
    </main>
  );
}
