"use client";

import type { ReactNode } from "react";
import { LoomInteractionCard } from "@/components/loom/interaction";
import { LoomActivityLine, LoomErrorNotice } from "@/components/loom/status";
import { LoomThread } from "@/components/loom/thread";
import { LoomToolCard } from "@/components/loom/tool";
import { LoomProvider } from "@/lib/loom/context";
import { useDemoChat } from "./demo-chat";
import { APPROVAL_CALL, QUESTION, SETTLED, SIGN_IN, TOOL_CALLS } from "./samples";

/** The hero's live conversation: the real `LoomThread` in its dark theme, driven by a scripted chat. */
export function LiveThread() {
  const chat = useDemoChat();
  return (
    <div className="loom-dark h-[600px] overflow-hidden rounded-xl text-left ring-1 ring-black/30 shadow-[0_40px_80px_-32px_oklch(0.3_0.08_122/0.55)]">
      <LoomThread chat={chat} title="Support" composer={{ placeholder: "Ask the demo agent…" }} />
    </div>
  );
}

/** Previews render answers into nothing, so their buttons work without an agent. */
function Preview({ children }: { children: ReactNode }) {
  return <LoomProvider respond={async () => undefined}>{children}</LoomProvider>;
}

export function ToolCallsPreview() {
  return (
    <Preview>
      <div className="flex flex-col gap-1">
        {TOOL_CALLS.map((part) => (
          <LoomToolCard key={part.callId} part={part} />
        ))}
      </div>
    </Preview>
  );
}

export function ApprovalPreview() {
  return (
    <Preview>
      <LoomToolCard part={APPROVAL_CALL} />
    </Preview>
  );
}

export function QuestionPreview() {
  return (
    <Preview>
      <LoomInteractionCard interaction={QUESTION} />
    </Preview>
  );
}

export function SignInPreview() {
  return (
    <Preview>
      <LoomInteractionCard interaction={SIGN_IN} />
    </Preview>
  );
}

export function StatusPreview() {
  return (
    <Preview>
      <div className="flex flex-col gap-6">
        <LoomActivityLine status="busy" activity={{ kind: "calling", names: ["search_docs", "get_invoice"] }} />
        <LoomInteractionCard interaction={SETTLED} />
        <LoomErrorNotice error={new Error("The model provider is rate limiting requests.")} onRetry={() => undefined} retryLabel="Try again" />
      </div>
    </Preview>
  );
}
