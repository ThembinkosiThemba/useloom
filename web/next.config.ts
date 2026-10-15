import type { NextConfig } from "next";
import { withLoom } from "useloom/next/plugin";

// The docs are a separate Blume app built with base "/docs" (see ../docs).
// In production, set DOCS_URL to the docs deployment; without it /docs is not proxied.
const DOCS_URL =
  process.env.DOCS_URL ??
  (process.env.NODE_ENV === "development"
    ? "http://localhost:4321"
    : undefined);

const nextConfig: NextConfig = {
  cacheComponents: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    if (!DOCS_URL) return [];
    const docs = [
      { source: "/docs", destination: `${DOCS_URL}/docs` },
      { source: "/docs/:path*", destination: `${DOCS_URL}/docs/:path*` },
    ];
    // Blume's dev server (Vite) serves modules from the site root rather than
    // under the base. Built docs keep every asset under /docs, so this is dev-only.
    const viteDev =
      process.env.NODE_ENV === "development"
        ? [
            "/@vite/:path*",
            "/@id/:path*",
            "/@fs/:path*",
            "/src/:path*",
            "/node_modules/:path*",
          ].map((source) => ({ source, destination: `${DOCS_URL}${source}` }))
        : [];
    return { beforeFiles: [], afterFiles: docs, fallback: viteDev };
  },
};

export default withLoom(nextConfig);
