import type { NextConfig } from "next";
import { withLoom } from "useloom/next/plugin";

const nextConfig: NextConfig = {};

// Writes .loom/agents.ts before `next build` and keeps it current during `next dev`.
export default withLoom(nextConfig);
