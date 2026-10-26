import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { UIMessage } from "ai";
import { afterAll, describe, expect, it, vi } from "vitest";
import { defineAgent, memoryStore, threadTitle, type Store } from "../src/index";
import { sqliteStore, type SqliteStore } from "../src/sqlite";
import { replyWith } from "./helpers";

const temps: string[] = [];
const closers: SqliteStore[] = [];
afterAll(async () => {
  await Promise.all(closers.map((s) => s.close()));
  await Promise.all(temps.map((dir) => rm(dir, { recursive: true, force: true })));
});

async function tempFile() {
  const dir = await mkdtemp(path.join(tmpdir(), "loom-store-"));
  temps.push(dir);
  return path.join(dir, "loom.db");
}

const thread = (text: string): UIMessage[] => [
  { id: "u", role: "user", parts: [{ type: "text", text }] },
  { id: "a", role: "assistant", parts: [{ type: "text", text: "ok" }] },
];

const stores: [string, () => Promise<Store>][] = [
  ["memoryStore", async () => memoryStore()],
  [
    "sqliteStore",
    async () => {
      const store = sqliteStore(await tempFile());
      closers.push(store);
      return store;
    },
  ],
];

describe.each(stores)("%s", (_name, create) => {
  it("lists a user's threads newest first, with titles, and pages with before", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const store = await create();
      vi.setSystemTime(1000);
      await store.save("ada/t1", thread("Where is order 42?"));
      vi.setSystemTime(2000);
      await store.save("ada/t2", thread("Refund   order\n7"));
      vi.setSystemTime(3000);
      await store.save("bob/t3", thread("Bob's question"));

      const listed = await store.list("ada/");
      expect(listed).toEqual([
        { id: "t2", title: "Refund order 7", updatedAt: 2000 },
        { id: "t1", title: "Where is order 42?", updatedAt: 1000 },
      ]);
      expect(await store.list("ada/", { limit: 1 })).toEqual([listed[0]]);
      expect(await store.list("ada/", { before: 2000 })).toEqual([listed[1]]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("never lists keys that belong to a longer user id", async () => {
    const store = await create();
    await store.save("ada/x/t1", thread("Someone else"));
    await store.save("ada/t2", thread("Mine"));
    expect((await store.list("ada/")).map((t) => t.id)).toEqual(["t2"]);
  });

  it("deletes threads", async () => {
    const store = await create();
    await store.save("ada/t1", thread("Hello"));
    await store.delete("ada/t1");
    expect(await store.load("ada/t1")).toBeNull();
    expect(await store.list("ada/")).toEqual([]);
    await store.delete("ada/missing");
  });
});

describe("threadTitle", () => {
  it("uses the first user message, on one line and shortened", () => {
    expect(threadTitle([])).toBe("");
    const long = "word ".repeat(40);
    const title = threadTitle(thread(long));
    expect(title).toHaveLength(80);
    expect(title.endsWith("…")).toBe(true);
  });
});

describe("sqliteStore migration", () => {
  it("opens a 0.5 database, adds titles, and lists its threads", async () => {
    const file = await tempFile();
    const old = new DatabaseSync(file);
    old.exec("CREATE TABLE loom_threads (key TEXT PRIMARY KEY, messages TEXT NOT NULL, updated_at INTEGER NOT NULL)");
    old.prepare("INSERT INTO loom_threads VALUES (?, ?, ?)").run("ada/t1", JSON.stringify(thread("Old thread")), 5);
    old.close();

    const store = sqliteStore(file);
    closers.push(store);
    expect(await store.list("ada/")).toEqual([{ id: "t1", title: "Old thread", updatedAt: 5 }]);
    expect(await store.load("ada/t1")).toEqual(thread("Old thread"));
  });
});

describe("thread endpoints", () => {
  const userAgent = (store: Store) =>
    defineAgent({
      model: replyWith("ok"),
      store,
      auth: (req) => {
        const id = req.headers.get("x-user");
        return id ? { id } : null;
      },
      owner: (user) => String(user.id),
    });
  const as = (user: string, url: string, method = "GET") =>
    new Request(`http://x/${url}`, { method, headers: { "x-user": user } });

  it("lists and deletes only the caller's threads", async () => {
    const store = memoryStore();
    await store.save("ada/t1", thread("Ada's"));
    await store.save("bob/t2", thread("Bob's"));
    const agent = userAgent(store);

    const ada = (await (await agent.fetch(as("ada", "?threads"))).json()) as { threads: { id: string }[] };
    expect(ada.threads.map((t) => t.id)).toEqual(["t1"]);

    // Bob deleting Ada's thread id only touches Bob's own (empty) key.
    expect((await agent.fetch(as("bob", "?threadId=t1", "DELETE"))).status).toBe(204);
    expect(await store.load("ada/t1")).not.toBeNull();

    expect((await agent.fetch(as("ada", "?threadId=t1", "DELETE"))).status).toBe(204);
    expect(await store.load("ada/t1")).toBeNull();
  });

  it("never lists threads without auth (answering threads: null), and rejects thread ids with slashes", async () => {
    const store = memoryStore();
    const agent = defineAgent({ model: replyWith("ok"), store });
    // Not an error: the browser keeps its own list instead.
    const listed = await agent.fetch(new Request("http://x/?threads"));
    expect(listed.status).toBe(200);
    expect(await listed.json()).toEqual({ threads: null });
    expect((await agent.fetch(new Request("http://x/?threadId=a/b"))).status).toBe(400);
    const post = new Request("http://x/", {
      method: "POST",
      body: JSON.stringify({ id: "../t", message: thread("hi")[0] }),
    });
    expect((await agent.fetch(post)).status).toBe(400);
  });
});
