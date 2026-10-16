import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { tool as aiTool } from "ai";
import { afterAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { defineAgent, fromFolder, tool } from "../src/index";
import { generate } from "../src/codegen";
import { replyWith } from "./helpers";

const shop = fileURLToPath(new URL("./fixtures/shop", import.meta.url));
const temps: string[] = [];

afterAll(async () => {
  await rm(path.join(shop, ".loom"), { recursive: true, force: true });
  await Promise.all(temps.map((dir) => rm(dir, { recursive: true, force: true })));
});

async function project(files: Record<string, string>) {
  const dir = await mkdtemp(path.join(tmpdir(), "loom-"));
  temps.push(dir);
  for (const [file, content] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(dir, file)), { recursive: true });
    await writeFile(path.join(dir, file), content);
  }
  return dir;
}

describe("generate", () => {
  it("writes a registry that wires folders into working agents", async () => {
    const result = await generate({ cwd: shop });
    expect(result.agents).toEqual(["support", "triage"]);
    expect(result.changed).toBe(true);

    const source = await readFile(result.outFile, "utf8");
    expect(source).toContain('from "../agents/support/tools/lookup-order"');
    expect(source).toContain('from "../agents/support/tools/orders/refunds"');
    expect(source).toContain('ModuleTools<typeof agent0Tools0, "billing">');
    expect(source).toContain("interface LoomAgents");
    expect(source).not.toContain("_shared");
    expect(source).not.toContain("_internal");
    expect(source).not.toContain("_drafts");

    const { agents } = await import(/* @vite-ignore */ result.outFile);
    expect(agents.support.config.instructions).toBe("You are the support agent for Acme.\n");
    expect(Object.keys(agents.support.config.tools).sort()).toEqual([
      "billing",
      "lookupOrder",
      "refundOrder",
      "refundStatus",
    ]);

    const res = await agents.support.fetch(
      new Request("http://test/", {
        method: "POST",
        body: JSON.stringify({
          id: "t1",
          messages: [{ id: "m1", role: "user", parts: [{ type: "text", text: "Where is 42?" }] }],
        }),
      }),
    );
    const body = await res.text();
    expect(body).toContain('"toolName":"lookupOrder"');
    expect(body).toContain("Order 42 has shipped.");
  });

  it("leaves the registry alone when nothing changed", async () => {
    await generate({ cwd: shop });
    expect((await generate({ cwd: shop })).changed).toBe(false);
  });

  it("explains what is wrong with a folder", async () => {
    const missing = await project({ "agents/support/instructions.md": "hi" });
    await expect(generate({ cwd: missing })).rejects.toThrow("agents/support has no agent.ts");

    const badName = await project({ "agents/my agent/agent.ts": "" });
    await expect(generate({ cwd: badName })).rejects.toThrow(/not a valid agent name/);

    await expect(generate({ cwd: await project({}) })).rejects.toThrow(/no agents folder/);
  });
});

describe("fromFolder", () => {
  const model = replyWith("ok");
  const lookup = tool({ description: "x", inputSchema: z.object({}), execute: () => null });

  const file = (path: string, module: Record<string, unknown>) => ({ path, module });

  it("refuses ambiguous definitions", () => {
    expect(() =>
      fromFolder(defineAgent({ model, instructions: "a" }), { name: "s", instructions: "b" }),
    ).toThrow(/both agent.ts and instructions.md/);

    expect(() =>
      fromFolder(defineAgent({ model, tools: { lookup } }), {
        name: "s",
        tools: [file("lookup.ts", { default: lookup })],
      }),
    ).toThrow(/tool "lookup" in both agent.ts and tools\/lookup.ts/);

    expect(() =>
      fromFolder(defineAgent({ model }), {
        name: "s",
        tools: [file("get-order.ts", { default: lookup }), file("orders/index.ts", { getOrder: lookup })],
      }),
    ).toThrow('agents/s/tools/orders/index.ts and tools/get-order.ts both define the tool "getOrder"');
  });

  it("checks exports", () => {
    expect(() => fromFolder({} as never, { name: "s" })).toThrow(/must default-export defineAgent/);
    expect(() =>
      fromFolder(defineAgent({ model }), { name: "s", tools: [file("lookup.ts", { default: () => {} })] }),
    ).toThrow("agents/s/tools/lookup.ts must default-export tool");
    expect(() =>
      fromFolder(defineAgent({ model }), { name: "s", tools: [file("util.ts", { LIMIT: 5 })] }),
    ).toThrow("agents/s/tools/util.ts exports no tools");
  });

  it("names tools by file, folder index, or export", () => {
    const agent = fromFolder(defineAgent({ model }), {
      name: "s",
      tools: [
        file("lookup-order.ts", { default: lookup }),
        file("billing/index.ts", { default: lookup }),
        file("orders/refunds.ts", { refundOrder: lookup, refundStatus: lookup, LIMIT: 5 }),
        file("crm/contacts.ts", { default: lookup, findContact: lookup }),
      ],
    });
    expect(Object.keys(agent.config.tools ?? {}).sort()).toEqual([
      "billing",
      "contacts",
      "findContact",
      "lookupOrder",
      "refundOrder",
      "refundStatus",
    ]);
  });

  it("accepts any AI SDK tool from tools/", () => {
    const plain = aiTool({ description: "x", inputSchema: z.object({}), execute: async () => null });
    const provider = { type: "provider", id: "test.search", args: {}, inputSchema: z.object({}) };
    const agent = fromFolder(defineAgent({ model }), {
      name: "s",
      tools: [file("lookup.ts", { default: lookup }), file("more.ts", { plain, provider })],
    });
    expect(Object.keys(agent.config.tools ?? {}).sort()).toEqual(["lookup", "plain", "provider"]);
  });
});
