import Link from "next/link";
import { AgentTrigger } from "useloom/ui";
import { Icon } from "./icon";
import { Logo } from "./logo";
import { ThemeSwitcher } from "./theme";

const LINKS = [
  { href: "/docs", label: "Docs" },
  { href: "/docs/quickstart", label: "Quickstart" },
  { href: "/ui", label: "UI" },
  { href: "https://github.com/ThembinkosiThemba/useloom", label: "GitHub" },
];

/** The site's top bar. Every page that uses it renders the "ask" agent's panel. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur">
      <nav className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" aria-label="Loom home" className="flex items-center gap-2">
          <Logo height={22} priority />
          <span className="rounded-full border border-border px-1.5 py-px font-mono text-[10px] font-normal text-muted">
            beta
          </span>
        </Link>
        <div className="hidden items-center gap-5 text-sm text-muted md:flex">
          {LINKS.map((link) => (
            <a key={link.href} href={link.href} className="transition-colors hover:text-foreground">
              {link.label}
            </a>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <a href="/docs" className="text-sm text-muted transition-colors hover:text-foreground md:hidden">
            Docs
          </a>
          <ThemeSwitcher className="hidden sm:inline-flex" />
          <AgentTrigger agent="ask" className="loom-nav-trigger" icon={<Icon name="auto_awesome" size={16} />}>
            Ask Loom
          </AgentTrigger>
        </div>
      </nav>
    </header>
  );
}
