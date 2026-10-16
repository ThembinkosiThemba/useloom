// The docs index (llms.txt), parsed into pages: what "@" suggests in Ask Loom.
const INDEX = "https://loom.mkhonta.com/docs/llms.txt";
const BASE = "https://loom.mkhonta.com/docs";

export interface DocsPage {
  slug: string;
  title: string;
  summary: string;
}

let cached: { at: number; pages: DocsPage[] } | undefined;

export async function docsPages(): Promise<DocsPage[]> {
  if (cached && Date.now() - cached.at < 10 * 60_000) return cached.pages;
  const res = await fetch(INDEX);
  if (!res.ok) return cached?.pages ?? [];
  const pages: DocsPage[] = [];
  for (const [, title, url, summary] of (await res.text()).matchAll(/^- \[([^\]]+)\]\(([^)]+)\): (.+)$/gm)) {
    if (!url.startsWith(BASE) || url.includes("/.well-known/")) continue;
    pages.push({ slug: url.slice(BASE.length).replace(/^\//, "") || "index", title, summary });
  }
  cached = { at: Date.now(), pages };
  return pages;
}
