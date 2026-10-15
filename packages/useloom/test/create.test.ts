import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { PROVIDERS, detectPackageManager, scaffold, type ProviderId } from "../src/create";

const templateDir = fileURLToPath(new URL("../templates/next", import.meta.url));
const temps: string[] = [];

afterAll(() => Promise.all(temps.map((dir) => rm(dir, { recursive: true, force: true }))));

async function tempDir() {
  const dir = await mkdtemp(path.join(tmpdir(), "loom-create-"));
  temps.push(dir);
  return dir;
}

describe("scaffold", () => {
  it.each(Object.keys(PROVIDERS) as ProviderId[])("creates a %s project", async (provider) => {
    const root = path.join(await tempDir(), "My Agent App");
    await scaffold({ dir: root, provider, templateDir, loomVersion: "0.4.2" });
    const p = PROVIDERS[provider];

    const pkg = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
    expect(pkg.name).toBe("my-agent-app");
    expect(pkg.dependencies.useloom).toBe("^0.4.2");
    expect(pkg.dependencies[p.pkg]).toBe(p.version);
    const providerDeps = Object.keys(pkg.dependencies).filter((d) => d.startsWith("@ai-sdk/") && d !== "@ai-sdk/react");
    expect(providerDeps).toEqual([p.pkg]);

    const agent = await readFile(path.join(root, "agents/assistant/agent.ts"), "utf8");
    expect(agent).toContain(`import { ${p.factory} } from "${p.pkg}";`);
    expect(agent).toContain(`${p.factory}("${p.model}")`);
    expect(await readFile(path.join(root, ".env.example"), "utf8")).toContain(`${p.env}=`);
  });

  it("renames the gitignore and leaves local artifacts behind", async () => {
    const root = path.join(await tempDir(), "app");
    await scaffold({ dir: root, provider: "anthropic", templateDir, loomVersion: "0.1.0" });
    const files = await readdir(root);
    expect(files).toContain(".gitignore");
    expect(files).not.toContain("_gitignore");
    for (const artifact of ["node_modules", ".next", ".loom", "next-env.d.ts"]) {
      expect(files).not.toContain(artifact);
    }
    expect(await readFile(path.join(root, ".gitignore"), "utf8")).toContain(".env*.local");
  });

  it("refuses a directory that already has files", async () => {
    const root = await tempDir();
    await mkdir(root, { recursive: true });
    await writeFile(path.join(root, "keep.txt"), "mine");
    await expect(
      scaffold({ dir: root, provider: "openai", templateDir, loomVersion: "0.1.0" }),
    ).rejects.toThrow(/not empty/);
  });
});

describe("detectPackageManager", () => {
  it("reads the launching package manager", () => {
    expect(detectPackageManager("pnpm/11.18.0 npm/? node/v24.18.1 win32 x64")).toBe("pnpm");
    expect(detectPackageManager("bun/1.3.0")).toBe("bun");
    expect(detectPackageManager("yarn/4.5.0 npm/? node/v24")).toBe("yarn");
    expect(detectPackageManager("npm/11.16.0 node/v24")).toBe("npm");
    expect(detectPackageManager("")).toBe("npm");
  });
});
