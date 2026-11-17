import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyCommand } from "../../_components/controls";
import { Highlight } from "../../_components/ui";
import { ItemView } from "../item-view";
import { ItemPreview } from "../previews";
import { CATALOG, installCommand, readItem } from "@/lib/catalog";

const CODE_ONLY = new Set(["eve", "core"]);

export function generateStaticParams() {
  return CATALOG.map((item) => ({ name: item.name }));
}

export async function generateMetadata({ params }: PageProps<"/components/[name]">): Promise<Metadata> {
  const { name } = await params;
  const item = CATALOG.find((i) => i.name === name);
  return item ? { title: `${item.title} · Loom`, description: item.summary } : {};
}

export default async function ComponentPage({ params }: PageProps<"/components/[name]">) {
  const { name } = await params;
  const index = CATALOG.findIndex((i) => i.name === name);
  if (index < 0) notFound();
  const item = CATALOG[index];
  const built = readItem(name);
  const next = CATALOG[index + 1];
  const lang = (target: string) => (target.endsWith(".css") ? "md" : "tsx");

  return (
    <article>
      <header className="px-5 pt-14 pb-10 sm:px-8 lg:px-12 lg:pt-20">
        <p className="font-mono text-xs tracking-wider text-muted uppercase">{item.group}</p>
        <h1 className="mt-4 text-4xl font-medium tracking-[-0.04em] sm:text-5xl">{item.title}</h1>
        <p className="mt-4 max-w-[56ch] text-lg/8 text-pretty text-muted">{built.description}</p>
        <div className="mt-8">
          <CopyCommand command={installCommand(name)} />
        </div>
      </header>

      <ItemView
        preview={CODE_ONLY.has(name) ? null : <ItemPreview name={name} />}
        files={built.files.map((f) => ({ target: f.target, content: f.content, code: <Highlight code={f.content} lang={lang(f.target)} /> }))}
      />

      <section className="grid gap-10 px-5 py-12 sm:px-8 lg:grid-cols-[minmax(0,1fr)_16rem] lg:px-12">
        <div className="min-w-0">
          <h2 className="text-xl font-medium tracking-[-0.015em]">Usage</h2>
          <pre className="mt-4 overflow-x-auto rounded-md bg-code px-4 py-3.5 font-mono text-[12.5px] leading-relaxed">
            <Highlight code={item.usage} lang="tsx" />
          </pre>
          <p className="mt-4 text-sm/6 text-muted">
            Props and details are in the{" "}
            <a href={item.group === "Layouts" ? "/docs/layouts" : item.group === "Foundations" ? "/docs/eve" : "/docs/components"} className="text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground">
              docs
            </a>
            .
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="font-mono text-xs tracking-wider text-muted uppercase">Installs</h2>
          <ul className="flex flex-col gap-1.5 font-mono text-[13px]">
            {built.files.map((f) => (
              <li key={f.target}>{f.target}</li>
            ))}
            {built.dependencies.map((d) => (
              <li key={d} className="text-muted">
                {d}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {next ? (
        <Link href={`/components/${next.name}`} className="flex items-center justify-between border-t border-border px-5 py-6 transition-colors hover:bg-subtle sm:px-8 lg:px-12">
          <span className="text-sm text-muted">Next</span>
          <span className="font-medium">{next.title} →</span>
        </Link>
      ) : null}
    </article>
  );
}
