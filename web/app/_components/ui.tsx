import { FileText, type LucideIcon } from "lucide-react";
import Image from "next/image";
import logo from "../../public/loom_landing_logo.png";

/** The Loom wordmark. The artwork is black, so it's inverted in dark mode. */
export function Logo({
  height = 22,
  priority = false,
  className = "",
}: {
  height?: number;
  priority?: boolean;
  className?: string;
}) {
  return (
    <Image
      src={logo}
      alt="Loom"
      priority={priority}
      style={{ height, width: "auto" }}
      className={`dark:invert ${className}`}
    />
  );
}

/** A framed panel for code and terminal output, with a title bar. */
export function Window({
  title,
  icon: Icon = FileText,
  actions,
  className = "",
  children,
}: {
  title: React.ReactNode;
  icon?: LucideIcon;
  actions?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-code ${className}`}
    >
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-border px-4 font-mono text-xs text-muted">
        <Icon size={14} />
        <span className="min-w-0 flex-1 truncate">{title}</span>
        {actions}
      </div>
      {children}
    </div>
  );
}

// Minimal syntax colouring for the site's static snippets.
// Not a general highlighter: it only needs to handle the code we ship here.
const TOKEN =
  /(\/\/.*$)|("(?:[^"\\]|\\.)*"|`[^`]*`)|\b(import|from|export|default|function|const|let|async|await|return|new|true|false|null|declare|module|interface|type)\b|\b([a-zA-Z_]\w*)(?=\()|^\s*([a-zA-Z_]\w*)(?=\??:\s)/gm;

// Shell: comments only.
const SHELL = /(#.*$)/gm;

const CLASS = ["", "tok-c", "tok-s", "tok-k", "tok-f", "tok-p"];

export function Highlight({ code, lang }: { code: string; lang: string }) {
  if (lang === "md") return <>{code}</>;

  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of code.matchAll(lang === "bash" ? SHELL : TOKEN)) {
    const group = m.findIndex((g, i) => i > 0 && g !== undefined);
    // Object keys match with their indentation; colour only the name.
    const start = m.index + m[0].length - m[group].length;
    if (start > last) parts.push(code.slice(last, start));
    parts.push(
      <span key={start} className={CLASS[group]}>
        {m[group]}
      </span>,
    );
    last = start + m[group].length;
  }
  parts.push(code.slice(last));
  return <>{parts}</>;
}
