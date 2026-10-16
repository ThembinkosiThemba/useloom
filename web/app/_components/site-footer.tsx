import { Logo } from "./logo";
import { ThemeSwitcher } from "./theme";

const COLUMNS = [
  {
    title: "Docs",
    links: [
      { href: "/docs/quickstart", label: "Quickstart" },
      { href: "/docs/agents", label: "Agents and tools" },
      { href: "/docs/auth", label: "Auth and access" },
      { href: "/docs/data", label: "Threads and data" },
      { href: "/docs/layouts", label: "UI layouts" },
    ],
  },
  {
    title: "Project",
    links: [
      { href: "https://github.com/ThembinkosiThemba/useloom", label: "GitHub" },
      { href: "https://www.npmjs.com/package/useloom", label: "npm" },
      { href: "https://github.com/ThembinkosiThemba/useloom/releases", label: "Releases" },
      { href: "https://github.com/ThembinkosiThemba/useloom/issues", label: "Issues" },
    ],
  },
  {
    title: "Explore",
    links: [
      { href: "/ui", label: "UI showcase" },
      { href: "/docs/llms.txt", label: "llms.txt" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1fr_auto]">
        <div className="flex flex-col items-start gap-4">
          <Logo height={24} />
          <p className="max-w-xs text-sm text-muted">
            The full-stack TypeScript framework for agents inside your product. MIT licensed.
          </p>
          <ThemeSwitcher />
        </div>
        <div className="grid grid-cols-2 gap-10 text-sm sm:grid-cols-3">
          {COLUMNS.map((col) => (
            <div key={col.title}>
              <p className="mb-3 font-medium">{col.title}</p>
              <ul className="space-y-2 text-muted">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <a href={link.href} className="transition-colors hover:text-foreground">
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
