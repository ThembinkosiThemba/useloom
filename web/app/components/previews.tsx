"use client";

import { useState, type ReactNode } from "react";
import { LoomComposer } from "@/components/loom/composer";
import { LoomInline } from "@/components/loom/inline";
import { LoomMarkdown } from "@/components/loom/markdown";
import { LoomMessageView } from "@/components/loom/message";
import { LoomMessageList } from "@/components/loom/message-list";
import { LoomPage } from "@/components/loom/page";
import { LoomPanel, LoomPanelTrigger, createLoomPanelController } from "@/components/loom/panel";
import { LoomEmptyState } from "@/components/loom/status";
import { LoomThread } from "@/components/loom/thread";
import { LoomWidget, LoomWidgetTrigger, createLoomWidgetController } from "@/components/loom/widget";
import { LoomProvider } from "@/lib/loom/context";
import { useDemoChat } from "../_components/demo-chat";
import { ApprovalPreview, QuestionPreview, SignInPreview, StatusPreview, ToolCallsPreview } from "../_components/live";
import { CONVERSATION } from "../_components/samples";

const MARKDOWN = `Here's what changed in **v2.4**:

- Invoices now show the **due date** in the list
- \`export\` takes a \`--since\` flag

\`\`\`bash
acme export --since 2026-11-01
\`\`\``;

const trigger =
  "inline-flex h-9 items-center rounded-full bg-loom-accent px-4 text-sm font-medium text-loom-accent-fg transition-[opacity,scale] duration-150 hover:opacity-85 active:scale-[0.97]";

function Box({ height = "h-[520px]", children }: { height?: string; children: ReactNode }) {
  return <div className={`${height} w-full overflow-hidden rounded-xl ring-1 ring-loom-border`}>{children}</div>;
}

function ThreadPreview() {
  const chat = useDemoChat();
  return (
    <Box height="h-[600px]">
      <LoomThread chat={chat} title="Support" />
    </Box>
  );
}

function ComposerPreview() {
  const [sent, setSent] = useState<string[]>([]);
  return (
    <div className="flex w-full flex-col gap-4">
      <LoomComposer
        chat={{
          status: "idle",
          canCancel: false,
          send: async (message) => setSent((all) => [...all, typeof message === "string" ? message : "(message with files)"]),
          cancel: async () => undefined,
        }}
      />
      {sent.length ? <p className="font-mono text-xs text-loom-muted">sent: {sent.at(-1)}</p> : null}
    </div>
  );
}

function WidgetPreview() {
  const chat = useDemoChat();
  const [widget] = useState(createLoomWidgetController);
  return (
    <div className="flex h-40 items-center justify-center">
      <LoomWidgetTrigger controller={widget} className={trigger}>
        Open the widget
      </LoomWidgetTrigger>
      <LoomWidget chat={chat} controller={widget} launcher={false} title="Support" />
    </div>
  );
}

function PanelPreview() {
  const chat = useDemoChat();
  const [panel] = useState(createLoomPanelController);
  return (
    <div className="flex h-40 items-center justify-center">
      <LoomPanelTrigger controller={panel} className={trigger}>
        Open the panel
      </LoomPanelTrigger>
      <LoomPanel chat={chat} controller={panel} title="Support" />
    </div>
  );
}

function InlinePreview() {
  const chat = useDemoChat();
  return <LoomInline chat={chat} title="Support" className="h-[560px] w-full" />;
}

function PagePreview() {
  const chat = useDemoChat();
  return (
    <Box height="h-[560px]">
      <LoomPage
        chat={chat}
        title="Support"
        className="h-full"
        sidebar={
          <nav className="flex flex-col gap-1 p-3 text-sm">
            {["Refund for #4182", "Address change", "API keys"].map((t, i) => (
              <span key={t} className={`rounded-loom-sm px-3 py-2 ${i === 0 ? "bg-loom-bg text-loom-fg" : "text-loom-muted"}`}>
                {t}
              </span>
            ))}
          </nav>
        }
      />
    </Box>
  );
}

function ThemePreview() {
  const tokens = ["bg", "fg", "muted", "subtle", "surface", "border", "accent", "user", "success", "warning", "danger", "signal"];
  return (
    <div className="grid w-full grid-cols-3 gap-x-6 gap-y-5 sm:grid-cols-4">
      {tokens.map((t) => (
        <div key={t} className="flex flex-col gap-2">
          <span className="h-12 rounded-loom-sm ring-1 ring-loom-border ring-inset" style={{ background: `var(--loom-${t})` }} />
          <span className="font-mono text-xs text-loom-muted">--loom-{t}</span>
        </div>
      ))}
    </div>
  );
}

const PREVIEWS: Record<string, () => ReactNode> = {
  thread: () => <ThreadPreview />,
  "message-list": () => (
    <Box height="h-[420px]">
      <LoomProvider>
        <LoomMessageList messages={CONVERSATION} />
      </LoomProvider>
    </Box>
  ),
  message: () => (
    <div className="flex w-full flex-col gap-6">
      {CONVERSATION.map((m) => (
        <LoomMessageView key={m.id} message={m} />
      ))}
    </div>
  ),
  composer: () => <ComposerPreview />,
  tool: () => (
    <div className="flex w-full flex-col gap-8">
      <ToolCallsPreview />
      <ApprovalPreview />
    </div>
  ),
  interaction: () => (
    <div className="grid w-full gap-10 md:grid-cols-2">
      <QuestionPreview />
      <SignInPreview />
    </div>
  ),
  markdown: () => (
    <div className="w-full">
      <LoomMarkdown>{MARKDOWN}</LoomMarkdown>
    </div>
  ),
  status: () => (
    <div className="grid w-full gap-10 md:grid-cols-2">
      <StatusPreview />
      <LoomProvider>
        <LoomEmptyState title="How can I help?" suggestions={["Where is my order?", "Change my address"]} />
      </LoomProvider>
    </div>
  ),
  panel: () => <PanelPreview />,
  widget: () => <WidgetPreview />,
  inline: () => <InlinePreview />,
  page: () => <PagePreview />,
  theme: () => <ThemePreview />,
};

export function ItemPreview({ name }: { name: string }) {
  const render = PREVIEWS[name];
  if (!render) return <p className="text-sm text-muted">This item is code only: it has nothing to show on its own.</p>;
  return <>{render()}</>;
}
