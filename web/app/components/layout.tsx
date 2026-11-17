import Link from "next/link";
import { SiteFooter, SiteHeader } from "../_components/site";
import { CATALOG, GROUPS } from "@/lib/catalog";

export default function ComponentsLayout({ children }: LayoutProps<"/components">) {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <div className="border-b border-border">
        <div className="mx-auto grid max-w-7xl border-border lg:grid-cols-[15rem_minmax(0,1fr)] xl:border-x">
          <aside className="hidden border-r border-border lg:block">
            <nav className="sticky top-14 flex max-h-[calc(100dvh-3.5rem)] flex-col gap-7 overflow-y-auto px-6 py-10 text-sm">
              <Link href="/components" className="font-medium">
                All components
              </Link>
              {GROUPS.map((group) => (
                <div key={group} className="flex flex-col gap-1">
                  <p className="mb-1 font-mono text-[11px] tracking-wider text-muted uppercase">{group}</p>
                  {CATALOG.filter((i) => i.group === group).map((item) => (
                    <Link key={item.name} href={`/components/${item.name}`} className="py-1 text-muted transition-colors hover:text-foreground">
                      {item.title}
                    </Link>
                  ))}
                </div>
              ))}
            </nav>
          </aside>
          <main className="min-w-0">{children}</main>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}
