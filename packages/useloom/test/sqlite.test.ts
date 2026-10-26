import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { UIMessage } from "ai";
import { afterAll, describe, expect, it } from "vitest";
import { defineAgent } from "../src/index";
import { sqliteStore, type SqliteStore } from "../src/sqlite";
import { replyWith } from "./helpers";

const temps: string[] = [];
const stores: SqliteStore[] = [];
afterAll(async () => {
  await Promise.all(stores.map((store) => store.close()));
  await Promise.all(temps.map((dir) => rm(dir, { recursive: true, force: true })));
});

/** Opens a store and closes it after the suite, so Windows can delete the files. */
function open(...args: Parameters<typeof sqliteStore>) {
  const store = sqliteStore(...args);
  stores.push(store);
  return store;
}

async function dbPath(name = "loom.db") {
  const dir = await mkdtemp(path.join(tmpdir(), "loom-sqlite-"));
  temps.push(dir);
  return path.join(dir, "nested", name);
}

const message = (id: string, text: string): UIMessage => ({
  id,
  role: "user",
  parts: [{ type: "text", text }],
});

describe("sqliteStore", () => {
  it("creates the file and table, then saves, overwrites and loads threads", async () => {
    const store = open(await dbPath());
    expect(await store.load("t1")).toBeNull();

    await store.save("t1", [message("1", "hi")]);
    await store.save("t1", [message("1", "hi"), message("2", "again")]);
    await store.save("t2", [message("3", "other")]);

    expect((await store.load("t1"))?.map((m) => m.id)).toEqual(["1", "2"]);
    expect((await store.load("t2"))?.map((m) => m.id)).toEqual(["3"]);
  });

  it("keeps threads across restarts", async () => {
    const file = await dbPath();
    await open({ path: file }).save("t", [message("1", "remember me")]);
    const reopened = open({ path: file });
    expect(await reopened.load("t")).toEqual([message("1", "remember me")]);
  });

  it("accepts an open database and a custom table", async () => {
    const db = new DatabaseSync(":memory:");
    const store = open({ database: db, table: "chat_threads" });
    await store.save("t", [message("1", "x")]);
    expect(db.prepare("SELECT key FROM chat_threads").all()).toEqual([{ key: "t" }]);
    expect(() => open({ database: db, table: "x; DROP TABLE y" })).toThrow(/not a valid table/);
  });

  it("serves a thread from a fresh agent after a restart, scoped per user", async () => {
    const file = await dbPath();
    const auth = (req: Request) => {
      const id = req.headers.get("x-user");
      return id ? { id } : null;
    };
    const first = defineAgent({ model: replyWith("Hello Ada."), store: open(file), auth, owner: (user) => String(user.id) });
    const res = await first.fetch(
      new Request("http://x/", {
        method: "POST",
        headers: { "x-user": "ada" },
        body: JSON.stringify({ id: "t1", messages: [message("m1", "Hi")] }),
      }),
    );
    await res.text();

    // A new process: new agent, new store, same file.
    const second = defineAgent({ model: replyWith("unused"), store: open(file), auth, owner: (user) => String(user.id) });
    const load = (user: string) =>
      second.fetch(new Request("http://x/?threadId=t1", { headers: { "x-user": user } })).then((r) => r.json());

    const ada = (await load("ada")) as { messages: UIMessage[] };
    expect(ada.messages.map((m) => m.role)).toEqual(["user", "assistant"]);
    expect(JSON.stringify(ada.messages)).toContain("Hello Ada.");
    expect(((await load("bob")) as { messages: UIMessage[] }).messages).toEqual([]);
  });
});
