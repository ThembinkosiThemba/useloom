import { z } from "zod";
import { connector, type Connector } from "./connector";
import type { ToolSet } from "ai";
import { tool, type CallerContext } from "./tool";

/** Anything with Supabase's `from()` and `rpc()`, e.g. a SupabaseClient. */
export interface SupabaseLike {
  from(relation: string): any;
  rpc(fn: string, args?: Record<string, unknown>): any;
}

export interface SupabaseTable {
  /** What the table holds, shown to the model. Defaults to the table's `COMMENT ON TABLE`. */
  description?: string;
  /** Only these columns, out of the ones the database reports. Omit for every column the caller can read. */
  columns?: string[];
  /** Allow inserts and filtered updates. Off by default. */
  write?: boolean;
  /** The column holding the caller's id, or `false` for a table that has none. Overrides the connector's `owner`. */
  owner?: string | false;
}

export interface SupabaseToolsOptions {
  /**
   * Build a client for this request, signed in as the caller, so your row level security
   * policies apply. A secret or service-role client is refused.
   */
  client: (ctx: CallerContext) => SupabaseLike | Promise<SupabaseLike>;
  /** The only tables and views the agent can see. Columns and descriptions come from the database. */
  tables: string[] | Record<string, SupabaseTable>;
  /**
   * The column that holds the caller's id on every table, e.g. `"user_id"`. Every read and update
   * is filtered by it and every insert sets it, on top of RLS. Set `owner: false` on a table without it.
   * Needs `ownerId`.
   */
  owner?: string;
  /**
   * The value of `owner` columns for this caller, from what your `auth` returned, e.g.
   * `(ctx) => ctx.user.userId`. Required when any table has an owner column.
   */
  ownerId?: (ctx: CallerContext) => string | number;
  /** Most rows a query returns. Default 50. */
  maxRows?: number;
  /** Tool name prefix. Default "supabase", giving supabaseQuery, supabaseInsert, supabaseUpdate. */
  prefix?: string;
  /** Ask the user before every insert and update. Default true. */
  approveWrites?: boolean;
}

/**
 * Run once in your database (as a migration) before using `supabaseTools`. Loom calls it to read
 * the listed tables' columns, comments and security settings. It returns no rows of data, and as
 * `security invoker` it only reports tables and columns the caller can already read.
 */
export const supabaseDescribeSQL = `create or replace function public.loom_describe(tables text[])
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'role', current_user,
    'bypassRls', (select r.rolsuper or r.rolbypassrls from pg_catalog.pg_roles r where r.rolname = current_user),
    'subject', nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub',
    'tables', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', c.relname,
        'kind', c.relkind,
        'description', pg_catalog.obj_description(c.oid, 'pg_class'),
        'rls', c.relrowsecurity,
        'securityInvoker', exists (
          select 1 from unnest(c.reloptions) o
          where lower(o) in ('security_invoker=true', 'security_invoker=on', 'security_invoker=1', 'security_invoker=yes')
        ),
        'columns', coalesce((
          select jsonb_agg(jsonb_build_object(
            'name', a.attname,
            'type', pg_catalog.format_type(a.atttypid, a.atttypmod),
            'nullable', not a.attnotnull,
            'description', pg_catalog.col_description(c.oid, a.attnum),
            'references', (
              select f.relname || '.' || fa.attname
              from pg_catalog.pg_constraint k
              join pg_catalog.pg_class f on f.oid = k.confrelid
              join pg_catalog.pg_attribute fa on fa.attrelid = k.confrelid and fa.attnum = k.confkey[1]
              where k.conrelid = c.oid and k.contype = 'f' and k.conkey = array[a.attnum]
              limit 1
            )
          ) order by a.attnum)
          from pg_catalog.pg_attribute a
          where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
            and pg_catalog.has_column_privilege(c.oid, a.attnum, 'SELECT')
        ), '[]'::jsonb)
      ))
      from pg_catalog.pg_class c
      join pg_catalog.pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relname = any(tables)
        and pg_catalog.has_any_column_privilege(c.oid, 'SELECT')
    ), '[]'::jsonb)
  );
$$;

revoke execute on function public.loom_describe(text[]) from public, anon;
grant execute on function public.loom_describe(text[]) to authenticated;
`;

interface Column {
  name: string;
  type: string;
  nullable: boolean;
  description: string | null;
  references: string | null;
}

interface Described {
  role: string;
  bypassRls: boolean | null;
  subject: string | null;
  tables: { name: string; kind: string; description: string | null; rls: boolean; securityInvoker: boolean; columns: Column[] }[];
}

/** A listed table as the agent sees it: its config, checked against what the database reported. */
interface Resolved {
  description?: string;
  columns: Column[];
  names: Set<string>;
  owner?: string;
}

const READ_OPERATORS = ["eq", "neq", "gt", "gte", "lt", "lte", "like", "ilike", "is", "in"] as const;
// Plain column names only: no relation embeds `t(*)`, JSON paths `a->b`, or casts `a::text`,
// which could reach tables outside the allowlist.
const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;
const MAX_WRITE_ROWS = 20;
// In production the schema is read once per server start (a migration ships with a deploy).
// In development it is read again after a few seconds, so a migration shows up without a restart.
const SCHEMA_TTL_MS = globalThis.process?.env?.NODE_ENV === "production" ? Infinity : 5_000;
const SQL_HINT = "Add it with the SQL in supabaseDescribeSQL from useloom/supabase (see the Loom docs, Supabase connector).";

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
    const t = tables[name];
    for (const column of [...(t.columns ?? []), ...(typeof t.owner === "string" ? [t.owner] : [])]) {
      if (!IDENTIFIER.test(column)) throw new Error(`Loom: "${column}" on ${name} is not a valid column name.`);
    }
  }
  if (options.owner !== undefined && !IDENTIFIER.test(options.owner)) {
    throw new Error(`Loom: "${options.owner}" is not a valid owner column.`);
  }
  const writable = names.filter((name) => tables[name].write);
  const maxRows = options.maxRows ?? 50;
  const prefix = options.prefix ?? "supabase";
  const ownerOf = (name: string) => {
    const own = tables[name].owner;
    return own === false ? undefined : (own ?? options.owner);
  };
  if (!options.ownerId && names.some(ownerOf)) {
    throw new Error(
      "Loom: supabaseTools has owner columns, so set ownerId(ctx) to say which value is the caller's, " +
        "e.g. ownerId: (ctx) => ctx.user.id.",
    );
  }

  const clientFor = async (ctx: CallerContext) => {
    const client = await options.client(ctx);
    checkKey(client);
    return client;
  };

  // Read and checked once, then cached; a failed read is retried on the next request.
  let schema: { at: number; promise: Promise<Map<string, Resolved>> } | undefined;
  const resolve = (ctx: CallerContext) => {
    if (!schema || Date.now() - schema.at > SCHEMA_TTL_MS) {
      const promise = clientFor(ctx).then((client) => describeTables(client, ctx, tables, ownerOf));
      promise.catch(() => {
        if (schema?.promise === promise) schema = undefined;
      });
      schema = { at: Date.now(), promise };
    }
    return schema.promise;
  };

  const ownerValue = (ctx: CallerContext) => {
    const id = options.ownerId!(ctx);
    if ((typeof id !== "string" || id === "") && typeof id !== "number") {
      throw new Error("Loom: supabaseTools' ownerId(ctx) returned no id for this caller.");
    }
    return id;
  };

  const checkColumns = (table: string, resolved: Resolved, columns: string[]) => {
    const bad = columns.find((c) => !IDENTIFIER.test(c) || !resolved.names.has(c));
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

  /** Checks the request, then runs `run` with the client, the table and the caller's id for its owner column. */
  const withTable = async <T>(
    table: string,
    ctx: CallerContext,
    run: (client: SupabaseLike, resolved: Resolved, owner?: { column: string; id: string | number }) => Promise<T>,
  ): Promise<T> => {
    const resolved = (await resolve(ctx)).get(table)!;
    const owner = resolved.owner ? { column: resolved.owner, id: ownerValue(ctx) } : undefined;
    return run(await clientFor(ctx), resolved, owner);
  };

  const tools: ToolSet = {
    [`${prefix}Query`]: tool({
      description: `Read rows from the database. Tables: ${names.join(", ")}. Their columns are in your instructions.`,
      inputSchema: z.object({
        table: z.enum(names as [string, ...string[]]),
        columns: z.array(z.string()).optional().describe("Columns to return. Omit for all."),
        filters: z.array(filter).optional(),
        orderBy: z.object({ column: z.string(), ascending: z.boolean().optional() }).optional(),
        limit: z.number().int().min(1).max(maxRows).optional(),
      }),
      execute: ({ table, columns, filters = [], orderBy, limit }, { context }) =>
        withTable(table, context, async (client, resolved, owner) => {
          const problem = checkColumns(table, resolved, [
            ...(columns ?? []),
            ...filters.map((f) => f.column),
            ...(orderBy ? [orderBy.column] : []),
          ]);
          if (problem) return { error: problem };

          const rows = Math.min(limit ?? maxRows, maxRows);
          const select = (columns?.length ? columns : resolved.columns.map((c) => c.name)).join(",");
          let query = client.from(table).select(select);
          if (owner) query = query.eq(owner.column, owner.id);
          query = applyFilters(query, filters);
          if (orderBy) query = query.order(orderBy.column, { ascending: orderBy.ascending ?? true });
          const { data, error } = await query.limit(rows);
          if (error) return { error: error.message };
          return { rows: data, truncated: data.length === rows };
        }),
    }),
  };

  if (writable.length > 0) {
    const writeTable = z.enum(writable as [string, ...string[]]);
    const values = z.record(z.string(), scalar);

    tools[`${prefix}Insert`] = tool({
      description: `Insert rows. Writable tables: ${writable.join(", ")}.`,
      inputSchema: z.object({ table: writeTable, rows: z.array(values).min(1).max(MAX_WRITE_ROWS) }),
      execute: ({ table, rows }, { context }) =>
        withTable(table, context, async (client, resolved, owner) => {
          const problem = checkColumns(table, resolved, rows.flatMap((row) => Object.keys(row)));
          if (problem) return { error: problem };
          if (owner && rows.some((row) => owner.column in row && row[owner.column] !== owner.id)) {
            return { error: `${owner.column} is set by the server to the signed-in user.` };
          }
          const owned = owner ? rows.map((row) => ({ ...row, [owner.column]: owner.id })) : rows;
          const { data, error } = await client.from(table).insert(owned).select();
          if (error) return { error: error.message };
          return { inserted: data };
        }),
    });

    tools[`${prefix}Update`] = tool({
      description: `Update rows matching every filter. Writable tables: ${writable.join(", ")}.`,
      inputSchema: z.object({
        table: writeTable,
        values,
        filters: z.array(filter).min(1).describe("At least one filter; updates never touch every row."),
      }),
      execute: ({ table, values, filters }, { context }) =>
        withTable(table, context, async (client, resolved, owner) => {
          const problem = checkColumns(table, resolved, [...Object.keys(values), ...filters.map((f) => f.column)]);
          if (problem) return { error: problem };
          if (owner && owner.column in values) {
            return { error: `${owner.column} cannot be changed.` };
          }
          let query = client.from(table).update(values);
          if (owner) query = query.eq(owner.column, owner.id);
          query = applyFilters(query, filters);
          const { data, error } = await query.select().limit(maxRows);
          if (error) return { error: error.message };
          return { updated: data };
        }),
    });
  }

  const approveWrites = options.approveWrites ?? true;
  const approval = approveWrites && writable.length > 0
    ? { [`${prefix}Insert`]: true, [`${prefix}Update`]: true }
    : undefined;
  return connector("supabase", tools, {
    approval,
    instructions: async (ctx) => describe(await resolve(ctx), `${prefix}Query`),
  });
}

/** Refuses a client made with a secret key: it bypasses row level security. */
function checkKey(client: SupabaseLike) {
  const key = (client as { supabaseKey?: unknown }).supabaseKey;
  if (typeof key !== "string") {
    throw new Error("Loom: supabaseTools needs a supabase-js client, so it can check the client's key.");
  }
  if (key.startsWith("sb_secret_") || jwtRole(key) === "service_role") {
    throw new Error(
      "Loom: supabaseTools was given a client with a secret (service role) key, which bypasses row level security. " +
        "Use the publishable (anon) key with the signed-in user's session.",
    );
  }
}

function jwtRole(token: string): unknown {
  const payload = token.split(".")[1];
  if (!payload) return undefined;
  try {
    return JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/"))).role;
  } catch {
    return undefined;
  }
}

/** Reads the listed tables from the database and refuses any setup where RLS would not protect the caller's rows. */
async function describeTables(
  client: SupabaseLike,
  ctx: CallerContext,
  tables: Record<string, SupabaseTable>,
  ownerOf: (name: string) => string | undefined,
): Promise<Map<string, Resolved>> {
  const { data, error } = await client.rpc("loom_describe", { tables: Object.keys(tables) });
  if (error) {
    if (error.code === "PGRST202" || error.code === "42883") {
      throw new Error(`Loom: the database has no loom_describe function. ${SQL_HINT}`);
    }
    if (error.code === "42501") {
      throw new Error(
        "Loom: supabaseTools' client may not call loom_describe, which only signed-in users can. " +
          "Create the client with the user's session or access token.",
      );
    }
    throw new Error(`Loom: could not read the database schema: ${error.message}`);
  }
  const found = data as Described;
  if (found.bypassRls) {
    throw new Error(`Loom: the database role "${found.role}" bypasses row level security. supabaseTools only runs as the signed-in user.`);
  }
  if (ctx.user && !found.subject) {
    throw new Error(
      "Loom: supabaseTools' client is not signed in, but the agent has a user. Create the client with the user's session or access token.",
    );
  }

  const problems: string[] = [];
  const resolved = new Map<string, Resolved>();
  for (const [name, config] of Object.entries(tables)) {
    const table = found.tables.find((t) => t.name === name);
    if (!table) {
      problems.push(`${name} does not exist in the public schema, or the signed-in role cannot read it.`);
      continue;
    }
    if (table.kind === "m" || table.kind === "f") {
      problems.push(`${name} is a ${table.kind === "m" ? "materialized view" : "foreign table"}, which cannot have row level security.`);
      continue;
    }
    if (table.kind === "v" && !table.securityInvoker) {
      problems.push(`${name} is a view without security_invoker, so it ignores row level security. Run: alter view ${name} set (security_invoker = true);`);
      continue;
    }
    if ((table.kind === "r" || table.kind === "p") && !table.rls) {
      problems.push(`${name} has row level security turned off. Run: alter table ${name} enable row level security;`);
      continue;
    }
    const missing = (config.columns ?? []).filter((c) => !table.columns.some((col) => col.name === c));
    if (missing.length > 0) {
      problems.push(`${name} has no column ${missing.join(", ")} the signed-in role can read.`);
      continue;
    }
    const owner = ownerOf(name);
    if (owner && !table.columns.some((col) => col.name === owner)) {
      problems.push(`${name} has no owner column ${owner}. Add it, or set owner: false on the table.`);
      continue;
    }
    const columns = config.columns ? table.columns.filter((c) => config.columns!.includes(c.name)) : table.columns;
    resolved.set(name, {
      description: config.description ?? table.description ?? undefined,
      columns,
      names: new Set(columns.map((c) => c.name)),
      owner,
    });
  }
  if (problems.length > 0) {
    throw new Error(`Loom: supabaseTools refused to start:\n- ${problems.join("\n- ")}`);
  }

  // Only point at tables the agent can see.
  const listed = new Set(Object.keys(tables));
  for (const table of resolved.values()) {
    for (const column of table.columns) {
      if (column.references && !listed.has(column.references.split(".")[0])) column.references = null;
    }
  }
  return resolved;
}

function describe(tables: Map<string, Resolved>, queryTool: string) {
  const lines = [...tables].map(([name, t]) => {
    const columns = t.columns.map((c) => {
      const notes = [c.references && `→ ${c.references}`, c.description].filter(Boolean).join("; ");
      return `  - ${c.name} ${c.type}${c.nullable ? "" : " not null"}${notes ? ` (${notes})` : ""}`;
    });
    const owned = t.owner ? ` Already limited to the signed-in user's rows.` : "";
    return `- ${name}${t.description ? `: ${t.description}` : ""}.${owned}\n${columns.join("\n")}`;
  });
  return `Database tables you can read with ${queryTool}:\n${lines.join("\n")}`;
}
