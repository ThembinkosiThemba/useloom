"use client";

import { useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { LoomAgentPicker } from "@/components/loom/agent-picker";
import { LoomCommandPalette, LoomCommandPaletteTrigger, createLoomCommandPaletteController } from "@/components/loom/command-palette";
import { LoomComposer } from "@/components/loom/composer";
import { LoomInline } from "@/components/loom/inline";
import { LoomMarkdown } from "@/components/loom/markdown";
import { LoomMessageList } from "@/components/loom/message-list";
import { LoomPage } from "@/components/loom/page";
import { LoomPanel, LoomPanelTrigger, createLoomPanelController } from "@/components/loom/panel";
import { LoomSessionList } from "@/components/loom/session-list";
import { LoomEmptyState } from "@/components/loom/status";
import { LoomThread } from "@/components/loom/thread";
import { LoomWidget, LoomWidgetTrigger, createLoomWidgetController } from "@/components/loom/widget";
import { LoomProvider } from "@/lib/loom/context";
import type { LoomSessionSummary } from "@/lib/loom/types";
import { useDemoChat } from "../_components/demo-chat";
import { ApprovalPreview, QuestionPreview, SignInPreview, StatusPreview, ToolCallsPreview } from "../_components/live";
import { AGENTS, COMMANDS, CONVERSATION, sampleSessions, searchPeople } from "../_components/samples";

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
      <LoomThread chat={chat} title="Support" composer={{ commands: COMMANDS, searchMentions: searchPeople }} commandShortcut="mod+k" />
    </Box>
  );
}

function ComposerPreview() {
  const [sent, setSent] = useState<string>();
  return (
    <div className="flex w-full flex-col gap-4">
      <LoomComposer
        commands={COMMANDS}
        searchMentions={searchPeople}
        placeholder="Type / for commands or @ to mention someone…"
        chat={{
          status: "idle",
          canCancel: false,
          send: async (message, options) =>
            setSent(
              (typeof message === "string" ? message : "(message with files)") +
                (options?.clientContext ? `\nclientContext: ${JSON.stringify(options.clientContext)}` : ""),
            ),
          cancel: async () => undefined,
        }}
      />
      {sent ? <p className="font-mono text-xs whitespace-pre-wrap text-loom-muted">sent: {sent}</p> : null}
    </div>
  );
}

function MessagePreview() {
  const [log, setLog] = useState<string>();
  return (
    <div className="flex w-full flex-col gap-4">
      <Box height="h-[420px]">
        <LoomProvider
          messageActions={{
            retry: (m) => setLog(`retry ${m.id}`),
            edit: (m) => setLog(`edit ${m.id}`),
            feedback: (m, rating) => setLog(`${rating} reply ${m.id}`),
          }}
        >
          <LoomMessageList messages={CONVERSATION} />
        </LoomProvider>
      </Box>
      <p className="font-mono text-xs text-loom-muted">{log ?? "Tab into the conversation, move with ↑ ↓, and press Enter for a message's actions."}</p>
    </div>
  );
}

function AgentPickerPreview() {
  const [agent, setAgent] = useState("support");
  return (
    <div className="flex h-56 items-start justify-center pt-6">
      <LoomProvider>
        <LoomAgentPicker agents={AGENTS} value={agent} onValueChange={setAgent} />
      </LoomProvider>
    </div>
  );
}

function CommandPalettePreview() {
  const [palette] = useState(createLoomCommandPaletteController);
  const [picked, setPicked] = useState<string>();
  return (
    <div className="flex h-40 flex-col items-center justify-center gap-3">
      <LoomProvider>
        <LoomCommandPaletteTrigger controller={palette} className={trigger}>
          Open the command palette
        </LoomCommandPaletteTrigger>
        <LoomCommandPalette commands={COMMANDS} controller={palette} onPick={(command) => setPicked(`/${command.name}`)} />
      </LoomProvider>
      {picked ? <p className="font-mono text-xs text-loom-muted">picked: {picked}</p> : null}
    </div>
  );
}

let opened: number | undefined;
const noSubscription = () => () => {};

/** Sample sessions dated from when the page opened; empty while prerendering, which can't read the clock. */
function useSampleSessions(): readonly LoomSessionSummary[] {
  const now = useSyncExternalStore(noSubscription, () => (opened ??= Date.now()), () => undefined);
  return useMemo(() => (now === undefined ? [] : sampleSessions(now)), [now]);
}

function SessionListPreview() {
  const all = useSampleSessions();
  const [deleted, setDeleted] = useState<readonly string[]>([]);
  const sessions = all.filter((s) => !deleted.includes(s.id));
  const [current, setCurrent] = useState("s1");
  return (
    <div className="w-72 rounded-xl bg-loom-subtle ring-1 ring-loom-border">
      <LoomProvider>
        <LoomSessionList
          sessions={sessions}
          currentId={current}
          onSelect={setCurrent}
          onNew={() => setCurrent("")}
          onDelete={(id) => setDeleted((ids) => [...ids, id])}
        />
      </LoomProvider>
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
  const sessions = useSampleSessions();
  const [current, setCurrent] = useState("s1");
  const [agent, setAgent] = useState("support");
  return (
    <Box height="h-[560px]">
      <LoomPage
        chat={chat}
        title={<LoomAgentPicker agents={AGENTS} value={agent} onValueChange={setAgent} />}
        className="h-full"
        sessions={{ sessions, currentId: current, onSelect: setCurrent, onNew: chat.newSession }}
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
  message: () => <MessagePreview />,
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
  "command-palette": () => <CommandPalettePreview />,
  "agent-picker": () => <AgentPickerPreview />,
  "session-list": () => <SessionListPreview />,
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
