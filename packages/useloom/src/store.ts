import type { UIMessage } from "ai";

/** One saved conversation, as a thread list shows it. */
export interface ThreadSummary {
  id: string;
  /** The first user message, shortened. Empty when the thread has none. */
  title: string;
  /** Last saved, in milliseconds since the epoch. */
  updatedAt: number;
}

export interface ListThreadsOptions {
  /** Most threads to return. Default 50. */
  limit?: number;
  /** Only threads updated before this time (ms), to page through older ones. */
  before?: number;
}

/**
 * Persists conversation threads. Keys are opaque strings built by Loom; when an
 * agent has `auth`, the key is scoped to the user so threads never leak across users.
 */
export interface Store {
  load(key: string): Promise<UIMessage[] | null>;
  save(key: string, messages: UIMessage[]): Promise<void>;
  /**
   * Threads whose key starts with `prefix`, newest first. `id` is the rest of the key; keys with
   * a further `/` after the prefix belong to someone else and are left out.
   */
  list(prefix: string, options?: ListThreadsOptions): Promise<ThreadSummary[]>;
  delete(key: string): Promise<void>;
}

const TITLE_LENGTH = 80;

/** A thread's title: its first user message, on one line and shortened. */
export function threadTitle(messages: UIMessage[]): string {
  const first = messages.find((m) => m.role === "user");
  const text = (first?.parts ?? [])
    .map((part) => (part.type === "text" ? part.text : ""))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > TITLE_LENGTH ? `${text.slice(0, TITLE_LENGTH - 1)}…` : text;
}

/** Applies a list's prefix, ownership and paging rules to summaries keyed by store key. */
export function selectThreads(
  rows: Iterable<{ key: string; title: string; updatedAt: number }>,
  prefix: string,
  { limit = 50, before }: ListThreadsOptions = {},
): ThreadSummary[] {
  const threads: ThreadSummary[] = [];
  for (const row of rows) {
    if (!row.key.startsWith(prefix)) continue;
    const id = row.key.slice(prefix.length);
    if (id.includes("/") || (before !== undefined && row.updatedAt >= before)) continue;
    threads.push({ id, title: row.title, updatedAt: row.updatedAt });
  }
  return threads.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, limit);
}

/** Keeps threads in process memory. For development and tests; lost on restart. */
export function memoryStore(): Store {
  const threads = new Map<string, { messages: UIMessage[]; title: string; updatedAt: number }>();
  return {
    async load(key) {
      return threads.get(key)?.messages ?? null;
    },
    async save(key, messages) {
      threads.set(key, { messages, title: threadTitle(messages), updatedAt: Date.now() });
    },
    async list(prefix, options) {
      return selectThreads(
        Array.from(threads, ([key, t]) => ({ key, title: t.title, updatedAt: t.updatedAt })),
        prefix,
        options,
      );
    },
    async delete(key) {
      threads.delete(key);
    },
  };
}
