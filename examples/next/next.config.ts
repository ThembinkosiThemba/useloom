import type { NextConfig } from "next";
import { withLoom } from "useloom/next/plugin";

// cacheComponents is Next's strictest prerendering mode; CI builds this app to keep Loom compatible with it.
const nextConfig: NextConfig = { cacheComponents: true };

// Writes .loom/agents.ts before `next build` and keeps it current during `next dev`.
export default withLoom(nextConfig);
