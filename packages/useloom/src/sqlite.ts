import type { UIMessage } from "ai";
import type { Store } from "./store";

/** The synchronous API shared by node:sqlite's DatabaseSync and better-sqlite3. */
export interface SqliteDatabase {
  exec(sql: string): unknown;
  close(): unknown;
  prepare(sql: string): {
    run(...params: any[]): unknown;
    get(...params: any[]): unknown;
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

  type Statements = {
    db: SqliteDatabase;
    select: ReturnType<SqliteDatabase["prepare"]>;
    upsert: ReturnType<SqliteDatabase["prepare"]>;
  };
  let ready: Promise<Statements> | undefined;

  // Opened on first use, so importing an agent never touches the disk.
  const open = () =>
    (ready ??= (async () => {
      const db = opts.database ?? (await openFile(opts.path ?? DEFAULT_SQLITE_PATH));
      db.exec(
        `CREATE TABLE IF NOT EXISTS ${table} (
          key TEXT PRIMARY KEY,
          messages TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        )`,
      );
      return {
        db,
        select: db.prepare(`SELECT messages FROM ${table} WHERE key = ?`),
        upsert: db.prepare(
          `INSERT INTO ${table} (key, messages, updated_at) VALUES (?, ?, ?)
           ON CONFLICT(key) DO UPDATE SET messages = excluded.messages, updated_at = excluded.updated_at`,
        ),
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
      upsert.run(key, JSON.stringify(messages), Date.now());
    },
    async close() {
      const opened = ready;
      ready = undefined;
      if (!opened || opts.database) return;
      (await opened.catch(() => null))?.db.close();
    },
  };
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
