import { z } from "zod";
import { connector, type Connector } from "./connector";
import type { ToolSet } from "ai";
import { tool, type ToolContext } from "./tool";

/** Anything with Supabase's `from()` query builder, e.g. a SupabaseClient. */
export interface SupabaseLike {
  from(relation: string): any;
}

export interface SupabaseTable {
  /** What the table holds, shown to the model. */
  description?: string;
  /** Columns the agent may read, filter and write. Omit to allow any plain column name. */
  columns?: string[];
  /** Allow inserts and filtered updates. Off by default. */
  write?: boolean;
}

export interface SupabaseToolsOptions {
  /**
   * Build a client for this request, carrying the signed-in user's session so your
   * row level security policies apply. Passing a service-role client bypasses RLS.
   */
  client: (ctx: ToolContext) => SupabaseLike | Promise<SupabaseLike>;
  /** The only tables the agent can see. */
  tables: string[] | Record<string, SupabaseTable>;
  /** Most rows a query returns. Default 50. */
  maxRows?: number;
  /** Tool name prefix. Default "supabase", giving supabaseQuery, supabaseInsert, supabaseUpdate. */
  prefix?: string;
  /** Ask the user before every insert and update. Default true. */
  approveWrites?: boolean;
}

const READ_OPERATORS = ["eq", "neq", "gt", "gte", "lt", "lte", "like", "ilike", "is", "in"] as const;
// Plain column names only: no relation embeds `t(*)`, JSON paths `a->b`, or casts `a::text`,
// which could reach tables outside the allowlist.
const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;
const MAX_WRITE_ROWS = 20;

const scalar = z.union([z.string(), z.number(), z.boolean(), z.null()]);
const filter = z.object({
  column: z.string(),
  op: z.enum(READ_OPERATORS),
  value: z.union([scalar, z.array(z.union([z.string(), z.number()]))]),
});
type Filter = z.infer<typeof filter>;

export function supabaseTools(options: SupabaseToolsOptions): Connector {
  const tables: Record<string, SupabaseTable> = Array.isArray(options.tables)
    ? Object.fromEntries(options.tables.map((name) => [name, {}]))
    : options.tables;
  const names = Object.keys(tables);
  if (names.length === 0) throw new Error("Loom: supabaseTools needs at least one table.");
  for (const name of names) {
    if (!IDENTIFIER.test(name)) throw new Error(`Loom: "${name}" is not a valid table name.`);
  }
  const writable = names.filter((name) => tables[name].write);
  const maxRows = options.maxRows ?? 50;
  const prefix = options.prefix ?? "supabase";

  const checkColumns = (table: string, columns: string[]) => {
    const allowed = tables[table].columns;
    const bad = columns.find((c) => !IDENTIFIER.test(c) || (allowed && !allowed.includes(c)));
    return bad === undefined ? null : `Column "${bad}" is not available on ${table}.`;
  };

  const applyFilters = (query: any, filters: Filter[]) => {
    for (const f of filters) {
      query = f.op === "in"
        ? query.in(f.column, Array.isArray(f.value) ? f.value : [f.value])
        : query.filter(f.column, f.op, f.value);
    }
    return query;
  };

  const tools: ToolSet = {
    [`${prefix}Query`]: tool({
      description: `Read rows from the database. ${describe(tables, names)}`,
      inputSchema: z.object({
        table: z.enum(names as [string, ...string[]]),
        columns: z.array(z.string()).optional().describe("Columns to return. Omit for all."),
        filters: z.array(filter).optional(),
        orderBy: z.object({ column: z.string(), ascending: z.boolean().optional() }).optional(),
        limit: z.number().int().min(1).max(maxRows).optional(),
      }),
      execute: async ({ table, columns, filters = [], orderBy, limit }, { context }) => {
        const problem = checkColumns(table, [
          ...(columns ?? []),
          ...filters.map((f) => f.column),
          ...(orderBy ? [orderBy.column] : []),
        ]);
        if (problem) return { error: problem };

        const rows = Math.min(limit ?? maxRows, maxRows);
        const select = columns?.length ? columns.join(",") : (tables[table].columns?.join(",") ?? "*");
        let query = (await options.client(context)).from(table).select(select);
        query = applyFilters(query, filters);
        if (orderBy) query = query.order(orderBy.column, { ascending: orderBy.ascending ?? true });
        const { data, error } = await query.limit(rows);
        if (error) return { error: error.message };
        return { rows: data, truncated: data.length === rows };
      },
    }),
  };

  if (writable.length > 0) {
    const writeTable = z.enum(writable as [string, ...string[]]);
    const values = z.record(z.string(), scalar);

    tools[`${prefix}Insert`] = tool({
      description: `Insert rows. Writable tables: ${writable.join(", ")}.`,
      inputSchema: z.object({ table: writeTable, rows: z.array(values).min(1).max(MAX_WRITE_ROWS) }),
      execute: async ({ table, rows }, { context }) => {
        const problem = checkColumns(table, rows.flatMap((row) => Object.keys(row)));
        if (problem) return { error: problem };
        const { data, error } = await (await options.client(context)).from(table).insert(rows).select();
        if (error) return { error: error.message };
        return { inserted: data };
      },
    });

    tools[`${prefix}Update`] = tool({
      description: `Update rows matching every filter. Writable tables: ${writable.join(", ")}.`,
      inputSchema: z.object({
        table: writeTable,
        values,
        filters: z.array(filter).min(1).describe("At least one filter; updates never touch every row."),
      }),
      execute: async ({ table, values, filters }, { context }) => {
        const problem = checkColumns(table, [...Object.keys(values), ...filters.map((f) => f.column)]);
        if (problem) return { error: problem };
        let query = (await options.client(context)).from(table).update(values);
        query = applyFilters(query, filters);
        const { data, error } = await query.select().limit(maxRows);
        if (error) return { error: error.message };
        return { updated: data };
      },
    });
  }

  const approveWrites = options.approveWrites ?? true;
  const approval = approveWrites && writable.length > 0
    ? { [`${prefix}Insert`]: true, [`${prefix}Update`]: true }
    : undefined;
  return connector("supabase", tools, { approval });
}

function describe(tables: Record<string, SupabaseTable>, names: string[]) {
  const lines = names.map((name) => {
    const t = tables[name];
    const columns = t.columns ? ` Columns: ${t.columns.join(", ")}.` : "";
    return `- ${name}${t.description ? `: ${t.description}` : ""}.${columns}`;
  });
  return `Tables:\n${lines.join("\n")}`;
}
