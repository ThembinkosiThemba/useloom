// The Loom docs as Ask Loom sees them: the index (llms.txt) for "@" suggestions, each page's
// Markdown for reading, and a keyword search over page sections.
const INDEX = "https://loom.mkhonta.com/docs/llms.txt";
const BASE = "https://loom.mkhonta.com/docs";
const TTL = 10 * 60_000;

export interface DocsPage {
  slug: string;
  title: string;
  summary: string;
}

let cached: { at: number; pages: DocsPage[] } | undefined;

export async function docsPages(): Promise<DocsPage[]> {
  if (cached && Date.now() - cached.at < TTL) return cached.pages;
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

const pageCache = new Map<string, { at: number; text: string }>();

/** One page as Markdown, or null if there is no such page. */
export async function docsPage(slug: string): Promise<string | null> {
  const hit = pageCache.get(slug);
  if (hit && Date.now() - hit.at < TTL) return hit.text;
  const res = await fetch(`${BASE}/${slug}.md`);
  if (!res.ok) return hit?.text ?? null;
  const text = await res.text();
  pageCache.set(slug, { at: Date.now(), text });
  return text;
}

export interface DocsSection {
  page: string;
  heading: string;
  /** Site-relative link to the section. */
  url: string;
  text: string;
}

const STOP = new Set(["the", "and", "for", "how", "what", "can", "does", "with", "use", "you", "loom", "this", "that", "are", "into", "from", "when", "why"]);

/** The page sections that best match a question, best first. */
export async function searchDocs(query: string, limit = 4): Promise<DocsSection[]> {
  const terms = [...new Set(query.toLowerCase().match(/[a-z0-9_]{3,}/g) ?? [])].filter((t) => !STOP.has(t));
  if (terms.length === 0) return [];

  const pages = await docsPages();
  const texts = await Promise.all(pages.map((p) => docsPage(p.slug)));
  const scored: (DocsSection & { score: number })[] = [];

  pages.forEach((page, i) => {
    const text = texts[i];
    if (!text) return;
    for (const section of splitSections(text, page.title)) {
      const heading = section.heading.toLowerCase();
      const body = section.text.toLowerCase();
      let score = 0;
      for (const term of terms) {
        if (heading.includes(term)) score += 5;
        score += Math.min(body.split(term).length - 1, 5);
      }
      if (score === 0) continue;
      const anchor = section.top ? "" : `#${slugify(section.heading)}`;
      scored.push({
        page: page.title,
        heading: section.heading,
        url: `/docs/${page.slug === "index" ? "" : page.slug}${anchor}`,
        text: section.text.length > 2000 ? `${section.text.slice(0, 2000)}…` : section.text,
        score,
      });
    }
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => ({ page: s.page, heading: s.heading, url: s.url, text: s.text }));
}

// Splits a page at its "##" and "###" headings; the text before the first heading is the intro.
function splitSections(markdown: string, title: string) {
  const body = markdown.replace(/^---[\s\S]*?---\s*/, "");
  const sections: { heading: string; text: string; top: boolean }[] = [];
  let current = { heading: title, lines: [] as string[], top: true };
  let fenced = false;
  for (const line of body.split("\n")) {
    if (line.startsWith("```")) fenced = !fenced;
    const heading = !fenced && /^#{2,3} (.+)$/.exec(line);
    if (heading) {
      sections.push({ heading: current.heading, text: current.lines.join("\n").trim(), top: current.top });
      current = { heading: heading[1].trim(), lines: [], top: false };
    } else {
      current.lines.push(line);
    }
  }
  sections.push({ heading: current.heading, text: current.lines.join("\n").trim(), top: current.top });
  return sections.filter((s) => s.text);
}

function slugify(heading: string) {
  return heading
    .toLowerCase()
    .replace(/`/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}
