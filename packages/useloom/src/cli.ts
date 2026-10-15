#!/usr/bin/env node
import { readFileSync, watch } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { DEFAULT_AGENTS_DIR, DEFAULT_OUT_FILE, generate } from "./codegen";
import {
  PROVIDERS,
  detectPackageManager,
  initGit,
  isProvider,
  run as runCommand,
  scaffold,
  type ProviderId,
} from "./create";

const HELP = `loom — the full-stack framework for AI agents

Usage
  loom create [dir]   Create a new Loom app (Next.js)
  loom gen            Write the agent registry once (run before your build)
  loom dev            Write the registry and rewrite it whenever agents/ changes

Options for create
  --provider <name>   ${Object.keys(PROVIDERS).join(", ")} (default: anthropic)
  -y, --yes           Accept defaults without prompting
  --no-install        Skip installing dependencies
  --no-git            Skip git init

Options for gen and dev
  --dir <path>        Agents folder (default: ${DEFAULT_AGENTS_DIR})
  --out <path>        Registry file (default: ${DEFAULT_OUT_FILE})

  -h, --help          Show this help
`;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  allowNegative: true,
  options: {
    dir: { type: "string" },
    out: { type: "string" },
    provider: { type: "string" },
    yes: { type: "boolean", short: "y" },
    install: { type: "boolean", default: true },
    git: { type: "boolean", default: true },
    help: { type: "boolean", short: "h" },
  },
});

const command = positionals[0];

async function regenerate() {
  const result = await generate({ agentsDir: values.dir, outFile: values.out });
  if (result.changed) {
    const list = result.agents.length ? result.agents.join(", ") : "none";
    console.log(`loom: wrote ${path.relative(process.cwd(), result.outFile)} (agents: ${list})`);
  }
}

function fail(error: unknown) {
  console.error(error instanceof Error ? error.message : error);
}

async function create() {
  const interactive = process.stdin.isTTY && !values.yes;
  const prompt = interactive ? createInterface({ input: process.stdin, output: process.stdout }) : null;
  const ask = async (question: string, fallback: string) =>
    ((await prompt?.question(`${question} (${fallback}) `))?.trim() || fallback);

  try {
    const dir = positionals[1] ?? (await ask("Project name?", "my-loom-app"));
    let provider = values.provider ?? (await ask(`Model provider? ${Object.keys(PROVIDERS).join(" / ")}`, "anthropic"));
    provider = provider.toLowerCase();
    if (!isProvider(provider)) {
      throw new Error(`Unknown provider "${provider}". Choose one of: ${Object.keys(PROVIDERS).join(", ")}.`);
    }
    prompt?.close();
    await createProject(dir, provider);
  } finally {
    prompt?.close();
  }
}

async function createProject(dir: string, provider: ProviderId) {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const { version } = JSON.parse(readFileSync(path.join(here, "../package.json"), "utf8"));
  const { root } = await scaffold({
    dir,
    provider,
    templateDir: path.join(here, "templates/next"),
    loomVersion: version,
  });
  console.log(`\nCreated ${dir} with ${PROVIDERS[provider].label}.`);

  const pm = detectPackageManager();
  if (values.install) {
    console.log(`Installing dependencies with ${pm}...\n`);
    if (!runCommand(pm, ["install"], root)) {
      console.log(`\nInstall failed. Run "${pm} install" in ${dir} to retry.`);
    }
  }
  if (values.git && initGit(root)) console.log("Initialized a git repository.");

  const runScript = pm === "npm" ? "npm run" : pm;
  console.log(`
Next steps:
  cd ${dir}
  cp .env.example .env.local      # then add your ${PROVIDERS[provider].env}
  ${runScript} dev

Docs: https://loom.mkhonta.com/docs
`);
}

if (values.help || !command) {
  console.log(HELP);
} else if (command === "create") {
  await create().catch((error) => {
    fail(error);
    process.exit(1);
  });
} else if (command === "gen") {
  await regenerate().catch((error) => {
    fail(error);
    process.exit(1);
  });
} else if (command === "dev") {
  await regenerate().catch(fail);
  const agentsDir = path.resolve(values.dir ?? DEFAULT_AGENTS_DIR);
  let timer: NodeJS.Timeout | undefined;
  watch(agentsDir, { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => regenerate().catch(fail), 100);
  });
  console.log(`loom: watching ${path.relative(process.cwd(), agentsDir) || "."}`);
} else {
  console.error(`loom: unknown command "${command}"\n`);
  console.log(HELP);
  process.exit(1);
}
