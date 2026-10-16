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
