#!/usr/bin/env node
import { watch } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { DEFAULT_AGENTS_DIR, DEFAULT_OUT_FILE, generate } from "./codegen";

const HELP = `loom — the full-stack framework for AI agents

Usage
  loom gen    Write the agent registry once (run before your build)
  loom dev    Write the registry and rewrite it whenever agents/ changes

Options
  --dir <path>   Agents folder (default: ${DEFAULT_AGENTS_DIR})
  --out <path>   Registry file (default: ${DEFAULT_OUT_FILE})
  -h, --help     Show this help
`;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    dir: { type: "string" },
    out: { type: "string" },
    help: { type: "boolean", short: "h" },
  },
});

const options = { agentsDir: values.dir, outFile: values.out };
const command = positionals[0];

async function run() {
  const result = await generate(options);
  if (result.changed) {
    const list = result.agents.length ? result.agents.join(", ") : "none";
    console.log(`loom: wrote ${path.relative(process.cwd(), result.outFile)} (agents: ${list})`);
  }
}

function fail(error: unknown) {
  console.error(error instanceof Error ? error.message : error);
}

if (values.help || !command) {
  console.log(HELP);
} else if (command === "gen") {
  await run().catch((error) => {
    fail(error);
    process.exit(1);
  });
} else if (command === "dev") {
  await run().catch(fail);
  const agentsDir = path.resolve(values.dir ?? DEFAULT_AGENTS_DIR);
  let timer: NodeJS.Timeout | undefined;
  watch(agentsDir, { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => run().catch(fail), 100);
  });
  console.log(`loom: watching ${path.relative(process.cwd(), agentsDir) || "."}`);
} else {
  console.error(`loom: unknown command "${command}"\n`);
  console.log(HELP);
  process.exit(1);
}
