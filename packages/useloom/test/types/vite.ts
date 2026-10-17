// Type tests: the Vite plugin fits Vite's own types, though `useloom/vite` does not import `vite`.
import { defineConfig, type Plugin } from "vite";
import { createRouteHandler } from "useloom/tanstack";
import { loom } from "useloom/vite";

const plugin: Plugin = loom();
defineConfig({ plugins: [loom({ agentsDir: "src/agents" }), plugin] });

// The handlers fit a TanStack Start server route's handler context.
type ServerHandler = (ctx: { request: Request; params: { name: string }; context: unknown }) => Promise<Response>;
const handlers: { GET: ServerHandler; POST: ServerHandler; DELETE: ServerHandler } = createRouteHandler({});
void handlers;
