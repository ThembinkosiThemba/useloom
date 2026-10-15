import type { NextConfig } from "next";
import { withLoom } from "useloom/next/plugin";

const nextConfig: NextConfig = {};

// Keeps .loom/agents.ts in sync with agents/ during `next dev` and before `next build`.
export default withLoom(nextConfig);
