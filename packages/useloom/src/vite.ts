import path from "node:path";
import { DEFAULT_AGENTS_DIR, generate, type GenerateOptions } from "./codegen";

// The parts of Vite's types this plugin uses, inlined so this module does not depend on `vite`.
interface ResolvedConfig {
  command: "build" | "serve";
  root: string;
}

interface DevServer {
  watcher: {
    add(paths: string | readonly string[]): unknown;
    on(event: "all", listener: (event: string, file: string) => void): unknown;
  };
}

/**
 * Keeps the agent registry current inside `vite dev` and writes it before `vite build`, so no
 * separate `loom dev` process or prebuild script is needed. Works with any Vite app, including
 * TanStack Start. Paths are relative to Vite's `root` unless `cwd` is given.
 *
 *   // vite.config.ts
 *   export default defineConfig({ plugins: [loom(), tanstackStart(), viteReact()] });
 */
export function loom(options: GenerateOptions = {}) {
  let resolved: GenerateOptions = options;

  return {
    name: "useloom",

    async configResolved(config: ResolvedConfig) {
      resolved = { ...options, cwd: options.cwd ?? config.root };
      if (config.command === "build") await generate(resolved);
      else await generate(resolved).catch(report);
    },

    configureServer(server: DevServer) {
      const dir = path.resolve(resolved.cwd ?? process.cwd(), resolved.agentsDir ?? DEFAULT_AGENTS_DIR);
      let timer: NodeJS.Timeout | undefined;
      server.watcher.add(dir);
      server.watcher.on("all", (_event, file) => {
        const rel = path.relative(dir, path.resolve(file));
        if (rel.startsWith("..") || path.isAbsolute(rel)) return;
        clearTimeout(timer);
        timer = setTimeout(() => {
          generate(resolved)
            .then((result) => {
              if (result.changed) console.log(`loom: agents updated (${result.agents.join(", ")})`);
            })
            .catch(report);
        }, 100);
      });
    },
  };
}

function report(error: unknown) {
  console.error(error instanceof Error ? error.message : error);
}
