import { watch } from "node:fs";
import path from "node:path";
import { DEFAULT_AGENTS_DIR, generate, type GenerateOptions } from "./codegen";

// Next's phase names, inlined so this module does not depend on `next`.
const DEV_SERVER = "phase-development-server";
const PRODUCTION_BUILD = "phase-production-build";

type ConfigFunction<T> = (phase: string, context: { defaultConfig: T }) => T | Promise<T>;

declare global {
  // Next can evaluate the config more than once per process; watch only once.
  var __loomWatching: boolean | undefined;
}

/**
 * Keeps the agent registry current inside `next dev` and writes it before `next build`,
 * so no separate `loom dev` process or prebuild script is needed.
 *
 *   // next.config.ts
 *   export default withLoom({ ...yourConfig });
 */
export function withLoom<T extends object>(
  nextConfig: T | ConfigFunction<T> = {} as T,
  options: GenerateOptions = {},
): ConfigFunction<T> {
  return async (phase, context) => {
    if (phase === PRODUCTION_BUILD) {
      await generate(options);
    } else if (phase === DEV_SERVER) {
      await generate(options).catch(report);
      if (!globalThis.__loomWatching) {
        globalThis.__loomWatching = true;
        watchAgents(options);
      }
    }
    return typeof nextConfig === "function" ? nextConfig(phase, context) : nextConfig;
  };
}

function watchAgents(options: GenerateOptions) {
  const dir = path.resolve(options.cwd ?? process.cwd(), options.agentsDir ?? DEFAULT_AGENTS_DIR);
  let timer: NodeJS.Timeout | undefined;
  try {
    watch(dir, { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        generate(options)
          .then((result) => {
            if (result.changed) console.log(`loom: agents updated (${result.agents.join(", ")})`);
          })
          .catch(report);
      }, 100);
    }).unref();
  } catch (error) {
    report(error);
  }
}

function report(error: unknown) {
  console.error(error instanceof Error ? error.message : error);
}
