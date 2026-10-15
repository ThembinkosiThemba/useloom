import { defineConfig } from "blume";
import { vercel } from "blume/deploy";

const SITE = "https://loom.mkhonta.com";

export default defineConfig({
  title: "Loom",
  description:
    "The full-stack framework for AI agents. Markdown for instructions, TypeScript for tools.",
  logo: { text: "loom", href: SITE },
  content: {
    root: "content",
  },
  // Served at <site>/docs: the Next.js app in ../web rewrites /docs/* here.
  // On Vercel the adapter publishes under /docs itself; elsewhere it is a plain static build.
  // site: the public domain, so canonical URLs and the sitemap point there, not at the docs deployment.
  deployment: process.env.VERCEL
    ? vercel({ base: "/docs", site: SITE })
    : { base: "/docs", site: SITE },
  theme: {
    accent: { light: "oklch(14.5% 0 0)", dark: "oklch(96% 0 0)" },
    radius: "md",
    mode: "system",
  },
});
