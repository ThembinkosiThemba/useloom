import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { loom } from "../src/vite";

const temps: string[] = [];

afterAll(async () => {
  await Promise.all(temps.map((dir) => rm(dir, { recursive: true, force: true })));
});

async function project() {
  const root = await mkdtemp(path.join(tmpdir(), "loom-vite-"));
  temps.push(root);
  await mkdir(path.join(root, "agents/support"), { recursive: true });
  await writeFile(path.join(root, "agents/support/agent.ts"), "export default {};\n");
  return root;
}

function fakeServer() {
  const added: string[] = [];
  const listeners: ((event: string, file: string) => void)[] = [];
  return {
    added,
    watcher: {
      add: (paths: string | readonly string[]) => added.push(...(typeof paths === "string" ? [paths] : paths)),
      on: (_event: "all", listener: (event: string, file: string) => void) => listeners.push(listener),
    },
    emit: (file: string) => listeners.forEach((listener) => listener("add", file)),
  };
}

describe("loom() Vite plugin", () => {
  it("writes the registry under Vite's root before a build", async () => {
    const root = await project();
    await loom().configResolved({ command: "build", root });
    const source = await readFile(path.join(root, ".loom/agents.ts"), "utf8");
    expect(source).toContain('"support": fromFolder');
  });

  it("fails the build when the agents folder is missing", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "loom-vite-"));
    temps.push(root);
    await expect(loom().configResolved({ command: "build", root })).rejects.toThrow(/no agents folder/);
  });

  it("reports instead of failing in dev", async () => {
    const root = await mkdtemp(path.join(tmpdir(), "loom-vite-"));
    temps.push(root);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await loom().configResolved({ command: "serve", root });
    expect(error).toHaveBeenCalledWith(expect.stringMatching(/no agents folder/));
    error.mockRestore();
  });

  it("rewrites the registry when a file under agents/ changes", async () => {
    const root = await project();
    const plugin = loom();
    await plugin.configResolved({ command: "serve", root });

    const server = fakeServer();
    plugin.configureServer(server);
    expect(server.added).toEqual([path.join(root, "agents")]);

    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await mkdir(path.join(root, "agents/billing"));
    await writeFile(path.join(root, "agents/billing/agent.ts"), "export default {};\n");
    server.emit(path.join(root, "src/unrelated.ts"));
    server.emit(path.join(root, "agents/billing/agent.ts"));

    await vi.waitFor(async () => {
      const source = await readFile(path.join(root, ".loom/agents.ts"), "utf8");
      expect(source).toContain('"billing": fromFolder');
    });
    expect(log).toHaveBeenCalledWith("loom: agents updated (billing, support)");
    log.mockRestore();
  });
});
