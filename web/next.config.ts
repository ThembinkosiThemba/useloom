import type { NextConfig } from "next";

// The docs are a separate Blume app built with base "/docs" (see ../docs).
const DOCS_URL = process.env.DOCS_URL ?? "http://localhost:4321";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    const docs = [
      { source: "/docs", destination: `${DOCS_URL}/docs` },
      { source: "/docs/:path*", destination: `${DOCS_URL}/docs/:path*` },
    ];
    // Blume's dev server (Vite) serves modules from the site root rather than
    // under the base. Built docs keep every asset under /docs, so this is dev-only.
    const viteDev =
      process.env.NODE_ENV === "development"
        ? ["/@vite/:path*", "/@id/:path*", "/@fs/:path*", "/src/:path*", "/node_modules/:path*"].map(
            (source) => ({ source, destination: `${DOCS_URL}${source}` }),
          )
        : [];
    return { beforeFiles: [], afterFiles: docs, fallback: viteDev };
  },
};

export default nextConfig;
