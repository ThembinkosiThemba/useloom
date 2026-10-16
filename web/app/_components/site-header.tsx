import Link from "next/link";

const LINKS = [
  { href: "/docs", label: "Docs" },
  { href: "/ui", label: "UI" },
  { href: "/docs/quickstart", label: "Quickstart" },
  { href: "https://github.com/ThembinkosiThemba/useloom", label: "GitHub" },
];

/** The site's top bar. `children` go on the right, e.g. the agent's opener. */
export function SiteHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-10 border-b border-border bg-background/80 backdrop-blur">
      <nav className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="font-semibold tracking-tight">
          loom
        </Link>
        <div className="flex items-center gap-5 text-sm text-muted sm:gap-6">
          {LINKS.map((link) => (
            <a key={link.href} href={link.href} className="transition-colors hover:text-foreground">
              {link.label}
            </a>
          ))}
          {children}
        </div>
      </nav>
    </header>
  );
}
