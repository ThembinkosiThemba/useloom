import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { CopyCommand, CopyPrompt } from "./_components/controls";
import {
  ApprovalPreview,
  LiveThread,
  QuestionPreview,
  SignInPreview,
  StatusPreview,
  ToolCallsPreview,
} from "./_components/live";
import { SiteFooter, SiteHeader } from "./_components/site";
import { Highlight } from "./_components/ui";
import { INSTALL_COMMAND, REGISTRY } from "@/lib/utils";

const LAYOUTS = [
  {
    name: "Panel",
    body: "Docked beside your product. The page stays usable while it's open.",
    code: "<LoomPanel chat={chat} />",
  },
  {
    name: "Widget",
    body: "A floating window from a launcher or any button of yours. A sheet on phones.",
    code: "<LoomWidget chat={chat} />",
  },
  {
    name: "Inline",
    body: "A card inside a page: a help center, a dashboard tile, an onboarding step.",
    code: "<LoomInline chat={chat} />",
  },
  {
    name: "Page",
    body: "The agent as the whole page, with room for your own sidebar.",
    code: "<LoomPage chat={chat} />",
  },
];

const STEPS = [
  {
    title: "Add the components",
    body: "The thread and everything it renders land in your project as files.",
    lang: "bash",
    code: INSTALL_COMMAND.replace(" https", " \\\n  https"),
  },
  {
    title: "Connect your agent",
    body: "useLoomEve works with eve: it takes useEveAgent's options and returns what the kit renders.",
    lang: "tsx",
    code: `const chat = useLoomEve({ agent: "support" });

return <LoomThread chat={chat} />;`,
  },
  {
    title: "Make it yours",
    body: "Render any tool as your own UI, or edit the files like the rest of your app.",
    lang: "tsx",
    code: `<LoomThread
  chat={chat}
  tools={{ get_order: (call) => <Order {...call.output} /> }}
/>`,
  },
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />

      <main className="flex-1">
        <Frame className="border-b">
          <div className="grid items-center gap-16 px-5 pt-14 pb-20 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-14 lg:px-12 lg:pt-24 lg:pb-28">
            <div>
              <h1 className="max-w-[12ch] text-5xl font-medium tracking-[-0.045em] text-balance sm:text-7xl">
                The interface for your agents
              </h1>
              <p className="mt-7 max-w-[42ch] text-lg/8 text-pretty text-muted">
                Chat, tool calls, approvals and sign-ins as components you
                install into your app and own. Connect them with one hook and
                your agent looks like it belongs in your product.
              </p>
              <CopyCommand
                className="mt-9"
                command={`npx shadcn@latest add ${REGISTRY}/thread.json`}
              />
              <div className="mt-5 flex items-center gap-6 text-sm">
                <Link
                  href="/components"
                  className="inline-flex items-center gap-1.5 font-medium transition-opacity hover:opacity-70"
                >
                  Browse components
                  <ArrowRight size={15} />
                </Link>
                <CopyPrompt />
              </div>
            </div>
            <figure className="m-0">
              {/* A solid block offset behind the demo, like a misregistered print. */}
              <div className="relative">
                <div aria-hidden className="absolute inset-0 rounded-xl" />
                <LiveThread />
              </div>
              <figcaption className="mt-8 text-sm/6 text-muted">
                The real components with a scripted agent. Approve or deny the
                refund, or ask it something.
              </figcaption>
            </figure>
          </div>
        </Frame>

        <Frame className="border-b">
          <Heading
            title="Every part an agent streams"
            body="Replies, reasoning, files, tool calls, approvals, questions and sign-ins each have a component. Kinds the kit doesn't know yet still render from the fields every request shares."
          />
          <div className="grid border-t border-border lg:grid-cols-2">
            <Cell label="Tool calls" className="lg:border-r">
              <ToolCallsPreview />
            </Cell>
            <Cell label="Approvals">
              <ApprovalPreview />
            </Cell>
            <Cell label="Questions" className="border-t lg:border-r">
              <QuestionPreview />
            </Cell>
            <Cell label="Sign-in" className="border-t">
              <SignInPreview />
            </Cell>
            <Cell label="Status" className="border-t lg:col-span-2">
              <div className="max-w-xl">
                <StatusPreview />
              </div>
            </Cell>
          </div>
        </Frame>

        <Frame className="border-b">
          <Heading
            title="Where your users already are"
            body="Four layouts around the same conversation. Open the panel or the widget from any button of your own."
          />
          <div className="grid border-t border-border sm:grid-cols-2 lg:grid-cols-4">
            {LAYOUTS.map((layout, i) => (
              <div
                key={layout.name}
                className={`flex flex-col gap-2 p-5 sm:p-8 ${i > 0 ? "max-sm:border-t" : ""} ${i % 2 === 1 ? "sm:border-l" : ""} ${i > 1 ? "sm:max-lg:border-t" : ""} ${i === 2 ? "lg:border-l" : ""} border-border`}
              >
                <p className="font-mono text-xs tracking-wider text-muted uppercase">
                  0{i + 1}
                </p>
                <h3 className="mt-2 text-xl/7 font-medium tracking-[-0.015em]">
                  {layout.name}
                </h3>
                <p className="text-sm/6 text-pretty text-muted">
                  {layout.body}
                </p>
                <code className="mt-auto pt-6 font-mono text-[13px]">
                  <Highlight code={layout.code} lang="tsx" />
                </code>
              </div>
            ))}
          </div>
        </Frame>

        <Frame className="border-b">
          <Heading
            title="Three steps to a working agent"
            body={`Any app with shadcn and Tailwind v4. The registry lives at ${REGISTRY.replace("https://", "")}.`}
          />
          <ol className="grid border-t border-border lg:grid-cols-3">
            {STEPS.map((step, i) => (
              <li
                key={step.title}
                className={`flex min-w-0 flex-col gap-2 p-5 sm:p-8 ${i > 0 ? "max-lg:border-t lg:border-l" : ""} border-border`}
              >
                <p className="font-mono text-xs tracking-wider text-muted uppercase">
                  {i + 1} · Step
                </p>
                <h3 className="mt-2 text-xl/7 font-medium tracking-[-0.015em]">
                  {step.title}
                </h3>
                <p className="text-sm/6 text-pretty text-muted">{step.body}</p>
                <pre className="mt-5 overflow-x-auto rounded-md bg-code px-4 py-3.5 font-mono text-[12.5px] leading-relaxed">
                  <Highlight code={step.code} lang={step.lang} />
                </pre>
              </li>
            ))}
          </ol>
        </Frame>

        <section>
          <div className="mx-auto flex max-w-7xl flex-col items-start px-5 py-24 sm:px-8 lg:px-12 lg:py-32">
            <h2 className="max-w-[14ch] text-5xl font-medium tracking-[-0.045em] text-balance sm:text-6xl lg:text-7xl">
              Give your agent a face
            </h2>
            <p className="mt-6 max-w-[44ch] text-lg/8 text-pretty text-muted">
              Install the thread, connect it with one hook, and change anything
              you like. It's your code.
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-6">
              <Link
                href="/docs/installation"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-foreground px-5 text-sm font-medium text-background transition-[opacity,scale] duration-150 hover:opacity-90 active:scale-[0.97]"
              >
                Read the docs
                <ArrowRight size={16} />
              </Link>
              <Link
                href="/components"
                className="text-sm font-medium underline decoration-border underline-offset-4 hover:decoration-foreground"
              >
                Browse components
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

/** One section of the page, separated from the next by a soft rule. */
function Frame({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`border-border ${className}`}>
      <div className="mx-auto max-w-7xl">{children}</div>
    </section>
  );
}

function Heading({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex flex-col gap-5 px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
      <h2 className="max-w-[20ch] text-4xl font-medium tracking-[-0.04em] text-balance sm:text-5xl lg:text-6xl">
        {title}
      </h2>
      <p className="max-w-[54ch] text-lg/8 text-balance text-muted">{body}</p>
    </div>
  );
}

function Cell({
  label,
  className = "",
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`flex min-w-0 flex-col gap-6 border-border p-5 sm:p-8 lg:p-10 ${className}`}
    >
      <p className="font-mono text-xs tracking-wider text-muted uppercase">
        {label}
      </p>
      {children}
    </div>
  );
}
