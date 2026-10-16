import type { UIMessage } from "ai";
import { threadTitle, type Store, type ThreadSummary } from "./store";

/** The synchronous API shared by node:sqlite's DatabaseSync and better-sqlite3. */
export interface SqliteDatabase {
  exec(sql: string): unknown;
  close(): unknown;
  prepare(sql: string): {
    run(...params: any[]): unknown;
    get(...params: any[]): unknown;
    all(...params: any[]): unknown[];
  };
}

export interface SqliteStoreOptions {
  /** Database file, created if missing. Default `.loom/loom.db`. */
  path?: string;
  /** An already open database (node:sqlite or better-sqlite3), used instead of `path`. */
  database?: SqliteDatabase;
  /** Table for threads, created if missing. Default `loom_threads`. */
  table?: string;
}

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;
export const DEFAULT_SQLITE_PATH = ".loom/loom.db";

export interface SqliteStore extends Store {
  /** Closes the database file this store opened. A `database` you passed in stays open. */
  close(): Promise<void>;
}

/**
 * Saves threads in a SQLite file. Uses Node's built-in node:sqlite (Node 22.13+), so there is
 * nothing to install. The file lives on local disk: use it in development and on long-running
 * servers, not on serverless hosts whose filesystem is temporary.
 */
export function sqliteStore(options: SqliteStoreOptions | string = {}): SqliteStore {
  const opts = typeof options === "string" ? { path: options } : options;
  const table = opts.table ?? "loom_threads";
  if (!IDENTIFIER.test(table)) throw new Error(`Loom: "${table}" is not a valid table name.`);

  type Statement = ReturnType<SqliteDatabase["prepare"]>;
  type Statements = { db: SqliteDatabase; select: Statement; upsert: Statement; list: Statement; remove: Statement };
  let ready: Promise<Statements> | undefined;

  // Opened on first use, so importing an agent never touches the disk.
  const open = () =>
    (ready ??= (async () => {
      const db = opts.database ?? (await openFile(opts.path ?? DEFAULT_SQLITE_PATH));
      db.exec(
        `CREATE TABLE IF NOT EXISTS ${table} (
          key TEXT PRIMARY KEY,
          messages TEXT NOT NULL,
          updated_at INTEGER NOT NULL,
          title TEXT NOT NULL DEFAULT ''
        )`,
      );
      migrate(db, table);
      return {
        db,
        select: db.prepare(`SELECT messages FROM ${table} WHERE key = ?`),
        upsert: db.prepare(
          `INSERT INTO ${table} (key, messages, updated_at, title) VALUES (?, ?, ?, ?)
           ON CONFLICT(key) DO UPDATE SET
             messages = excluded.messages, updated_at = excluded.updated_at, title = excluded.title`,
        ),
        // Keys under the prefix with no further "/": another user's keys never match.
        list: db.prepare(
          `SELECT substr(key, ?) AS id, title, updated_at AS updatedAt FROM ${table}
           WHERE substr(key, 1, ?) = ? AND instr(substr(key, ?), '/') = 0 AND updated_at < ?
           ORDER BY updated_at DESC LIMIT ?`,
        ),
        remove: db.prepare(`DELETE FROM ${table} WHERE key = ?`),
      };
    })().catch((error) => {
      ready = undefined;
      throw error;
    }));

  return {
    async load(key) {
      const { select } = await open();
      const row = select.get(key) as { messages: string } | undefined;
      return row ? (JSON.parse(row.messages) as UIMessage[]) : null;
    },
    async save(key, messages) {
      const { upsert } = await open();
      upsert.run(key, JSON.stringify(messages), Date.now(), threadTitle(messages));
    },
    async list(prefix, { limit = 50, before } = {}) {
      const { list } = await open();
      const start = prefix.length + 1;
      return list.all(start, prefix.length, prefix, start, before ?? Number.MAX_SAFE_INTEGER, limit) as ThreadSummary[];
    },
    async delete(key) {
      const { remove } = await open();
      remove.run(key);
    },
    async close() {
      const opened = ready;
      ready = undefined;
      if (!opened || opts.database) return;
      (await opened.catch(() => null))?.db.close();
    },
  };
}

/** Brings a table from an older Loom up to date: adds `title` and fills it from each thread. */
function migrate(db: SqliteDatabase, table: string) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (columns.some((c) => c.name === "title")) return;
  db.exec(`ALTER TABLE ${table} ADD COLUMN title TEXT NOT NULL DEFAULT ''`);
  const update = db.prepare(`UPDATE ${table} SET title = ? WHERE key = ?`);
  for (const row of db.prepare(`SELECT key, messages FROM ${table}`).all() as { key: string; messages: string }[]) {
    update.run(threadTitle(JSON.parse(row.messages)), row.key);
  }
}

async function openFile(file: string): Promise<SqliteDatabase> {
  let sqlite: typeof import("node:sqlite");
  try {
    sqlite = await import("node:sqlite");
  } catch {
    throw new Error(
      "Loom: sqliteStore needs Node 22.13 or newer (node:sqlite). " +
        "On older Node, pass `database` from better-sqlite3.",
    );
  }
  const { mkdirSync } = await import("node:fs");
  const path = await import("node:path");
  mkdirSync(path.dirname(path.resolve(file)), { recursive: true });

  const db = new sqlite.DatabaseSync(file);
  // WAL lets the dev server's reloads and parallel requests share the file safely.
  db.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;");
  return db;
}
