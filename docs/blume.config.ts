import { defineConfig } from "blume";
import { vercel } from "blume/deploy";

const SITE = "https://loom.mkhonta.com";

export default defineConfig({
  title: "Loom",
  description:
    "The full-stack framework for AI agents. Markdown for instructions, TypeScript for tools.",
  // The wordmark is baked into the image, so no text beside it. Icons in public/ are picked up by name.
  logo: { image: { light: "/logo.png", dark: "/logo-dark.png", alt: "Loom" }, text: "", href: SITE },
  content: {
    root: "content",
  },
  // Pages in reading order, then the files Blume generates for coding agents.
  navigation: {
    sidebar: [
      "/",
      "/quickstart",
      "/agents",
      "/layouts",
      "/auth",
      "/models",
      "/data",
      {
        label: "For agents",
        collapsed: false,
        items: [
          { label: "llms.txt", href: "/llms.txt", icon: "bot" },
          { label: "llms-full.txt", href: "/llms-full.txt", icon: "file-text" },
        ],
      },
    ],
  },
  // Served at <site>/docs: the Next.js app in ../web rewrites /docs/* here.
  // On Vercel the adapter publishes under /docs itself; elsewhere it is a plain static build.
  // site: the public domain, so canonical URLs and the sitemap point there, not at the docs deployment.
  deployment: process.env.VERCEL
    ? vercel({ base: "/docs", site: SITE })
    : { base: "/docs", site: SITE },
  // The "Was this page helpful?" rating goes nowhere without an analytics adapter; off until one is set up.
  feedback: false,
  theme: {
    accent: { light: "oklch(14.5% 0 0)", dark: "oklch(96% 0 0)" },
    radius: "md",
    mode: "system",
  },
});
