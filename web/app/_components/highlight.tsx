// Minimal syntax colouring for the landing page's static TS snippets.
// Not a general highlighter: it only needs to handle the code we ship here.
const TOKEN =
  /(\/\/.*$)|("(?:[^"\\]|\\.)*"|`[^`]*`)|\b(import|from|export|default|function|const|async|await|return)\b|\b([a-zA-Z_]\w*)(?=\()/gm;

const CLASS = ["", "tok-c", "tok-s", "tok-k", "tok-f"];

export function Highlight({ code, lang }: { code: string; lang: string }) {
  if (lang === "md") return <>{code}</>;

  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of code.matchAll(TOKEN)) {
    if (m.index > last) parts.push(code.slice(last, m.index));
    const group = m.findIndex((g, i) => i > 0 && g !== undefined);
    parts.push(
      <span key={m.index} className={CLASS[group]}>
        {m[0]}
      </span>,
    );
    last = m.index + m[0].length;
  }
  parts.push(code.slice(last));
  return <>{parts}</>;
}
