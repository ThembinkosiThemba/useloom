import Link from "next/link";
import { ThemeSwitcher } from "./controls";
import { Logo } from "./ui";

const GITHUB = "https://github.com/ThembinkosiThemba/useloom";

const LINKS = [
  { href: "/docs", label: "Docs" },
  { href: "/docs/installation", label: "Installation" },
  { href: "/docs/components", label: "Components" },
  { href: GITHUB, label: "GitHub" },
];

const COLUMNS = [
  {
    title: "Docs",
    links: [
      { href: "/docs/installation", label: "Installation" },
      { href: "/docs/eve", label: "Connect eve" },
      { href: "/docs/theming", label: "Theming" },
      { href: "/docs/components", label: "Components" },
      { href: "/docs/layouts", label: "Layouts" },
    ],
  },
  {
    title: "Project",
    links: [
      { href: GITHUB, label: "GitHub" },
      { href: `${GITHUB}/issues`, label: "Issues" },
      { href: "https://eve.dev", label: "eve" },
    ],
  },
  {
    title: "Explore",
    links: [
      { href: "/r/registry.json", label: "Registry" },
      { href: "/docs/llms.txt", label: "llms.txt" },
    ],
  },
];

/** The site's top bar. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur">
      <nav className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Link
          href="/"
          aria-label="Loom home"
          className="flex items-center gap-2"
        >
          <Logo height={22} priority />
          <span className="rounded-full border border-border px-1.5 py-px font-mono text-[10px] font-normal text-muted">
            beta
          </span>
        </Link>
        <div className="hidden items-center gap-5 text-sm text-muted md:flex">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="transition-colors hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <a
            href="/docs"
            className="text-sm text-muted transition-colors hover:text-foreground md:hidden"
          >
            Docs
          </a>
          <ThemeSwitcher />
        </div>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1fr_auto]">
        <div className="flex flex-col items-start gap-4">
          <Logo height={24} />
          <p className="max-w-xs text-sm text-muted">
            Chat, tool and approval components that work with eve, installed
            as source. MIT licensed.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-10 text-sm sm:grid-cols-3">
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <p className="mb-3 font-medium">{col.title}</p>
              <ul className="space-y-2 text-muted">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <a
                      href={link.href}
                      className="transition-colors hover:text-foreground"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </footer>
  );
}
