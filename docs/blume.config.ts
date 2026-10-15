import { defineConfig } from "blume";
import { vercel } from "blume/deploy";

export default defineConfig({
  title: "Loom",
  description:
    "The full-stack framework for AI agents. Markdown for instructions, TypeScript for tools.",
  logo: { text: "loom", href: "/" },
  content: {
    root: "content",
  },
  // Served at <site>/docs: the Next.js app in ../web rewrites /docs/* here.
  // On Vercel the adapter publishes under /docs itself; elsewhere it is a plain static build.
  deployment: process.env.VERCEL ? vercel({ base: "/docs" }) : { base: "/docs" },
  theme: {
    accent: { light: "oklch(14.5% 0 0)", dark: "oklch(96% 0 0)" },
    radius: "md",
    mode: "system",
  },
});
