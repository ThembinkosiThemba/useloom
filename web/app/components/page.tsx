import type { Metadata } from "next";
import Link from "next/link";
import { CATALOG, GROUPS } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Components · Loom",
  description: "Every Loom component: a live preview, its source, and the command that installs it.",
};

export default function ComponentsIndex() {
  return (
    <>
      <div className="px-5 pt-14 pb-12 sm:px-8 lg:px-12 lg:pt-20">
        <h1 className="max-w-[16ch] text-4xl font-medium tracking-[-0.04em] text-balance sm:text-6xl">Components</h1>
        <p className="mt-5 max-w-[52ch] text-lg/8 text-pretty text-muted">
          Each one installs into your app as source with the shadcn CLI, along with what it needs. Open one to try it, read its code, and
          copy the command.
        </p>
      </div>
      {GROUPS.map((group) => (
        <section key={group} className="border-t border-border">
          <p className="px-5 pt-8 pb-4 font-mono text-xs tracking-wider text-muted uppercase sm:px-8 lg:px-12">{group}</p>
          <ul className="grid sm:grid-cols-2">
            {CATALOG.filter((i) => i.group === group).map((item, i) => (
              <li key={item.name} className={`border-t border-border ${i % 2 === 1 ? "sm:border-l" : ""}`}>
                <Link href={`/components/${item.name}`} className="group flex h-full flex-col gap-1.5 px-5 py-6 transition-colors hover:bg-subtle sm:px-8 lg:px-12">
                  <span className="flex items-center justify-between font-medium">
                    {item.title}
                    <span className="font-mono text-xs text-muted">{item.name}</span>
                  </span>
                  <span className="text-sm/6 text-pretty text-muted">{item.summary}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
