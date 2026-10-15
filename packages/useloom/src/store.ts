import type { UIMessage } from "ai";

/**
 * Persists conversation threads. Keys are opaque strings built by Loom; when an
 * agent has `auth`, the key is scoped to the user so threads never leak across users.
 */
export interface Store {
  load(key: string): Promise<UIMessage[] | null>;
  save(key: string, messages: UIMessage[]): Promise<void>;
}

/** Keeps threads in process memory. For development and tests; lost on restart. */
export function memoryStore(): Store {
  const threads = new Map<string, UIMessage[]>();
  return {
    async load(key) {
      return threads.get(key) ?? null;
    },
    async save(key, messages) {
      threads.set(key, messages);
    },
  };
}
