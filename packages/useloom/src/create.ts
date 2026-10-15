import { spawnSync } from "node:child_process";
import { cp, readdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export const PROVIDERS = {
  anthropic: {
    label: "Anthropic",
    pkg: "@ai-sdk/anthropic",
    version: "^4.0.80",
    factory: "anthropic",
    model: "claude-sonnet-5-5",
    env: "ANTHROPIC_API_KEY",
  },
  openai: {
    label: "OpenAI",
    pkg: "@ai-sdk/openai",
    version: "^4.0.94",
    factory: "openai",
    model: "gpt-5.6",
    env: "OPENAI_API_KEY",
  },
  google: {
    label: "Google",
    pkg: "@ai-sdk/google",
    version: "^4.0.96",
    factory: "google",
    model: "gemini-3.8-flash",
    env: "GOOGLE_GENERATIVE_AI_API_KEY",
  },
} as const;

export type ProviderId = keyof typeof PROVIDERS;

export function isProvider(value: string): value is ProviderId {
  return Object.hasOwn(PROVIDERS, value);
}

export interface ScaffoldOptions {
  /** Directory to create. Must not exist or be empty. */
  dir: string;
  provider: ProviderId;
  /** The template to copy. */
  templateDir: string;
  /** The useloom version the new project depends on. */
  loomVersion: string;
}

// Local artifacts that must never be copied into a new project.
const SKIP = new Set(["node_modules", ".next", ".loom", ".env.local", "next-env.d.ts"]);
const TEMPLATE_PROVIDER = "@ai-sdk/anthropic";

/** Copies the starter template into `dir` and tailors it to the chosen provider. */
export async function scaffold(options: ScaffoldOptions) {
  const root = path.resolve(options.dir);
  const existing = await readdir(root).catch(() => []);
  if (existing.length > 0) {
    throw new Error(`${options.dir} already exists and is not empty.`);
  }

  await cp(options.templateDir, root, {
    recursive: true,
    filter: (source) => {
      const name = path.basename(source);
      return !SKIP.has(name) && !name.endsWith(".tsbuildinfo");
    },
  });
  // npm drops .gitignore from published packages, so the template ships it as _gitignore.
  await rename(path.join(root, "_gitignore"), path.join(root, ".gitignore"));

  const provider = PROVIDERS[options.provider];
  const name = packageName(path.basename(root));

  const pkgPath = path.join(root, "package.json");
  const pkg = JSON.parse(await readFile(pkgPath, "utf8"));
  pkg.name = name;
  delete pkg.dependencies[TEMPLATE_PROVIDER];
  pkg.dependencies[provider.pkg] = provider.version;
  pkg.dependencies.useloom = `^${options.loomVersion}`;
  pkg.dependencies = Object.fromEntries(Object.entries(pkg.dependencies).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);

  await writeFile(
    path.join(root, "agents/assistant/agent.ts"),
    `import { ${provider.factory} } from "${provider.pkg}";
import { defineAgent } from "useloom";
import { sqliteStore } from "useloom/sqlite";

export default defineAgent({
  model: ${provider.factory}("${provider.model}"),
  store: sqliteStore(), // threads saved to .loom/loom.db
});
`,
  );

  await writeFile(
    path.join(root, ".env.example"),
    `# Copy to .env.local and add your key.\n${provider.env}=\n\n` +
      `# Needed in production if any tool requires approval (openssl rand -base64 32).\n# LOOM_APPROVAL_SECRET=\n`,
  );

  return { root, name };
}

/** The package manager that launched us, from npm_config_user_agent. */
export function detectPackageManager(userAgent = process.env.npm_config_user_agent ?? "") {
  for (const pm of ["pnpm", "yarn", "bun"] as const) {
    if (userAgent.startsWith(`${pm}/`)) return pm;
  }
  return "npm" as const;
}

export function run(command: string, args: string[], cwd: string) {
  const result = spawnSync(command, args, {
    cwd,
    stdio: "inherit",
    // Package managers are .cmd shims on Windows and need a shell to launch.
    shell: process.platform === "win32",
  });
  return result.status === 0;
}

/** Initializes a git repository unless `root` is already inside one or git is missing. */
export function initGit(root: string) {
  const inside = spawnSync("git", ["rev-parse", "--is-inside-work-tree"], { cwd: root, stdio: "ignore" });
  if (inside.error || inside.status === 0) return false;
  return spawnSync("git", ["init", "--quiet"], { cwd: root, stdio: "ignore" }).status === 0;
}

function packageName(dir: string) {
  const name = dir
    .toLowerCase()
    .replace(/[^a-z0-9-._~]+/g, "-")
    .replace(/^[-._]+|-+$/g, "");
  return name || "loom-app";
}
