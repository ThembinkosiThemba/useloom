import { ArrowRight } from "lucide-react";
import { CopyCommand, CopyPrompt } from "./_components/controls";
import { LiveThread, PartsGallery } from "./_components/live";
import { SiteFooter, SiteHeader } from "./_components/site";
import { Highlight } from "./_components/ui";
import { INSTALL_COMMAND, REGISTRY } from "@/lib/utils";

const LAYOUTS = [
  { name: "Panel", body: "Docked beside your product. The page stays usable while it's open.", code: "<LoomPanel chat={chat} />" },
  { name: "Widget", body: "A floating window from a corner launcher or any button you choose. A sheet on phones.", code: "<LoomWidget chat={chat} />" },
  { name: "Inline", body: "A card inside a page: a help center, a dashboard tile, an onboarding step.", code: "<LoomInline chat={chat} />" },
  { name: "Page", body: "The agent as the whole page, with room for your own sidebar.", code: "<LoomPage chat={chat} />" },
];

const CONNECT = `"use client";

import { LoomThread } from "@/components/loom/thread";
import { useLoomEve } from "@/lib/loom/eve";

export function Support() {
  const chat = useLoomEve({ agent: "support" });
  return <LoomThread chat={chat} />;
}`;

const CUSTOM = `<LoomThread
  chat={chat}
  tools={{
    get_order: (call) => <OrderCard {...call.output} />,
  }}
/>`;

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />

      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl items-center gap-14 px-4 pt-16 pb-28 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:pt-24">
          <div>
            <h1 className="display text-5xl font-semibold sm:text-7xl">The interface for your agents.</h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-pretty text-muted">
              Chat, tool and approval components you install as source and connect with one hook. Your agent, in your product, looking like
              it belongs there.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <a
                href="/docs/installation"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-medium text-accent-foreground transition-[opacity,scale] duration-150 hover:opacity-90 active:scale-[0.97]"
              >
                Get started
                <ArrowRight size={16} />
              </a>
              <CopyPrompt />
            </div>
          </div>
          <div>
            <LiveThread />
            <p className="mt-4 text-sm text-muted">A scripted agent. Approve or deny the refund, or ask it something.</p>
          </div>
        </section>

        <Section
          title="Every part an agent streams."
          body="Replies, reasoning, files, tool calls, approvals, questions and sign-ins each have a component. Request kinds the kit doesn't know yet still render from the fields every request shares."
        >
          <PartsGallery />
        </Section>

        <Section title="Where your users already are." body="Four layouts around the same conversation. Open the panel or the widget from any button of your own.">
          <dl className="grid gap-x-12 gap-y-10 sm:grid-cols-2">
            {LAYOUTS.map((layout) => (
              <div key={layout.name}>
                <dt className="font-medium">{layout.name}</dt>
                <dd className="mt-1.5 text-sm leading-relaxed text-muted">{layout.body}</dd>
                <dd className="mt-3 font-mono text-[13px]">
                  <Highlight code={layout.code} lang="tsx" />
                </dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section
          title="Three steps to a working agent."
          body={`Any app with shadcn and Tailwind v4. The components land in your project as files, so they're yours to change. The registry lives at ${REGISTRY.replace("https://", "")}.`}
        >
          <ol className="flex flex-col gap-12">
            <Step n={1} title="Add the components">
              <Code lang="bash">{INSTALL_COMMAND.replace(" https", " \\\n  https")}</Code>
            </Step>
            <Step n={2} title="Connect your agent">
              <p className="text-sm leading-relaxed text-muted">
                <code className="font-mono text-foreground">useLoomEve</code> works with eve: it takes the same options as{" "}
                <code className="font-mono text-foreground">useEveAgent</code> and returns everything the kit renders.
              </p>
              <Code lang="tsx">{CONNECT}</Code>
            </Step>
            <Step n={3} title="Make it yours">
              <p className="text-sm leading-relaxed text-muted">Render any tool as your own UI, or edit the components like any other file in your app.</p>
              <Code lang="tsx">{CUSTOM}</Code>
            </Step>
          </ol>
        </Section>

        <section className="mx-auto max-w-6xl px-4 pt-12 pb-36 sm:px-6">
          <h2 className="display max-w-2xl text-4xl font-semibold sm:text-6xl">Give your agent a face.</h2>
          <div className="mt-10 flex flex-wrap items-center gap-3">
            <CopyCommand command={`npx shadcn@latest add ${REGISTRY}/thread.json`} />
            <a href="/docs" className="inline-flex h-12 items-center gap-1.5 px-3 text-sm font-medium text-muted transition-colors hover:text-foreground">
              Read the docs
              <ArrowRight size={16} />
            </a>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function Section({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <section className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[minmax(0,20rem)_1fr] lg:gap-16 lg:py-28">
      <div className="lg:sticky lg:top-24 lg:self-start">
        <h2 className="text-2xl font-semibold tracking-tight text-balance">{title}</h2>
        <p className="mt-3 leading-relaxed text-pretty text-muted">{body}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex min-w-0 flex-col gap-3">
      <h3 className="font-medium">
        <span className="mr-3 font-mono text-sm text-muted tabular-nums">{n}</span>
        {title}
      </h3>
      {children}
    </li>
  );
}

function Code({ lang, children }: { lang: string; children: string }) {
  return (
    <pre className="overflow-x-auto rounded-xl bg-subtle px-5 py-4 font-mono text-[13px] leading-relaxed">
      <Highlight code={children} lang={lang} />
    </pre>
  );
}
