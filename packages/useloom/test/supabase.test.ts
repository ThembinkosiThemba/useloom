import { PGlite } from "@electric-sql/pglite";
import { createClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import type { Tool } from "ai";
import { z } from "zod";
import { defineAgent, tool, type ToolContext } from "../src/index";
import { supabaseDescribeSQL, supabaseTools, type SupabaseToolsOptions } from "../src/supabase";
import { replyWith } from "./helpers";

type Call = { method: string; url: URL; body: any; auth: string | null };

// A real Postgres with Supabase's roles, so loom_describe runs as it would in a project.
const db = new PGlite();

beforeAll(async () => {
  await db.exec(`
    create role anon;
    create role authenticated;

    create table people (id text primary key, user_id text not null, name text);
    create table orders (
      id int primary key,
      user_id text not null,
      person_id text references people(id),
      status text,
      total numeric(10,2),
      secret text
    );
    comment on table orders is 'Customer orders';
    comment on column orders.total is 'In dollars';
    alter table people enable row level security;
    alter table orders enable row level security;
    grant select on people to authenticated;
    grant select (id, user_id, person_id, status, total) on orders to authenticated;

    create table open_notes (id int primary key, body text);
    grant select on open_notes to authenticated;

    create view order_totals with (security_invoker = true) as
      select user_id, sum(total) as total from orders group by user_id;
    create view leaky as select * from people;
    create materialized view stats as select 1 as n;
    grant select on order_totals, leaky, stats to authenticated;

    create table hidden (id int primary key);
    alter table hidden enable row level security;
  `);
  await db.exec(supabaseDescribeSQL);
});

/** Runs loom_describe as a role with JWT claims, as PostgREST does for a signed-in request. */
async function describeAs(tables: string[], role = "authenticated", claims: object | null = { sub: "ada" }) {
  return db.transaction(async (tx) => {
    if (role !== "postgres") await tx.query(`set local role ${role}`);
    if (claims) await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
    const { rows } = await tx.query<{ d: unknown }>("select public.loom_describe($1::text[]) as d", [tables]);
    return rows[0].d;
  });
}

/**
 * A real supabase-js client whose table calls are captured instead of sent. `rpc("loom_describe")`
 * is answered by the Postgres above, as `role` with `claims`.
 */
function fakeSupabase({
  rows = [{ id: 1 }] as unknown[],
  key = "sb_publishable_test",
  role = "authenticated",
  claims = { sub: "ada" } as object | null,
} = {}) {
  const calls: Call[] = [];
  const client = () =>
    createClient("https://project.supabase.co", key, {
      accessToken: async () => "user-jwt",
      global: {
        fetch: async (input, init) => {
          const url = new URL(String(input));
          const body = init?.body ? JSON.parse(String(init.body)) : undefined;
          if (url.pathname === "/rest/v1/rpc/loom_describe") {
            return describeAs(body.tables, role, claims).then(
              (d) => Response.json(d),
              (e: { code?: string; message: string }) => Response.json({ code: e.code, message: e.message }, { status: 403 }),
            );
          }
          calls.push({ method: init?.method ?? "GET", url, body, auth: new Headers(init?.headers).get("authorization") });
          return Response.json(rows);
        },
      },
    });
  return { calls, client };
}

const ctx = { user: { id: "ada" }, threadId: "t", request: new Request("http://x"), state: {} } as ToolContext;
const ownerId = (c: { user: unknown }) => (c.user as { id: string }).id;

function inputOf(t: Tool) {
  return t.inputSchema as unknown as { safeParse(v: unknown): { success: boolean } };
}

/** Runs a tool as the AI SDK would, with `ctx` as its context. */
function run(t: Tool, input: unknown, context = ctx) {
  return t.execute!(input, { toolCallId: "call", messages: [], context });
}

function connect(options: Partial<SupabaseToolsOptions> & Pick<SupabaseToolsOptions, "tables">, fake = fakeSupabase()) {
  return { ...fake, ...supabaseTools({ client: fake.client, ...options }) };
}

describe("loom_describe", () => {
  it("reports columns the caller can read, comments, foreign keys and security settings", async () => {
    const d = (await describeAs(["orders", "order_totals", "leaky", "stats", "hidden", "nope"])) as any;
    expect(d).toMatchObject({ role: "authenticated", bypassRls: false, subject: "ada" });
    const byName = Object.fromEntries(d.tables.map((t: any) => [t.name, t]));

    // `hidden` has no grant and `nope` does not exist: neither is reported.
    expect(Object.keys(byName).sort()).toEqual(["leaky", "order_totals", "orders", "stats"]);
    expect(byName.orders).toMatchObject({ kind: "r", rls: true, description: "Customer orders" });
    expect(byName.orders.columns.map((c: any) => c.name)).toEqual(["id", "user_id", "person_id", "status", "total"]);
    expect(byName.orders.columns.find((c: any) => c.name === "total")).toMatchObject({
      type: "numeric(10,2)",
      nullable: true,
      description: "In dollars",
    });
    expect(byName.orders.columns.find((c: any) => c.name === "person_id").references).toBe("people.id");
    expect(byName.order_totals).toMatchObject({ kind: "v", securityInvoker: true });
    expect(byName.leaky).toMatchObject({ kind: "v", securityInvoker: false });
    expect(byName.stats.kind).toBe("m");
  });

  it("flags a role that bypasses RLS, and a request without a signed-in user", async () => {
    expect(await describeAs(["orders"], "postgres")).toMatchObject({ bypassRls: true });
    // Only signed-in users may call it.
    await expect(describeAs(["orders"], "anon", null)).rejects.toThrow("permission denied for function loom_describe");
    expect(await describeAs(["orders"], "authenticated", null)).toMatchObject({ subject: null });
  });
});

describe("supabaseTools", () => {
  it("tells the model the schema it read from the database", async () => {
    const { instructions } = connect({ tables: ["orders", "people", "order_totals"] });
    const text = await instructions!(ctx);
    expect(text).toContain("- orders: Customer orders.");
    expect(text).toContain("  - total numeric(10,2) (In dollars)");
    expect(text).toContain("  - person_id text (→ people.id)");
    expect(text).toContain("  - id integer not null");
    expect(text).not.toContain("secret");
    expect(text).toContain("- order_totals.");
  });

  it("drops references to tables the agent cannot see, and keeps a description set in code", async () => {
    const { instructions } = connect({ tables: { orders: { description: "Orders placed", columns: ["id", "person_id"] } } });
    const text = await instructions!(ctx);
    expect(text).toContain("- orders: Orders placed.");
    expect(text).toMatch(/^  - person_id text$/m);
    expect(text).not.toContain("status");
  });

  it("queries with the request's client, the discovered columns, filters, ordering and a row cap", async () => {
    const fake = fakeSupabase({ rows: [{ id: 7, status: "open" }] });
    const seen: unknown[] = [];
    const { tools } = supabaseTools({
      client: (c) => {
        seen.push(c.user);
        return fake.client();
      },
      tables: ["orders"],
      maxRows: 10,
    });

    const result = await run(tools.supabaseQuery, {
      table: "orders",
      columns: ["id", "status"],
      filters: [
        { column: "status", op: "eq", value: "open" },
        { column: "id", op: "in", value: [7, 8] },
      ],
      orderBy: { column: "total", ascending: false },
    });

    expect(result).toEqual({ rows: [{ id: 7, status: "open" }], truncated: false });
    expect(seen[0]).toEqual({ id: "ada" });
    const { url, auth } = fake.calls[0];
    expect(url.pathname).toBe("/rest/v1/orders");
    expect(url.searchParams.get("select")).toBe("id,status");
    expect(url.searchParams.get("status")).toBe("eq.open");
    expect(url.searchParams.get("id")).toBe("in.(7,8)");
    expect(url.searchParams.get("order")).toBe("total.desc");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(auth).toBe("Bearer user-jwt");

    // Without columns, it selects every column the caller can read, never `*`.
    await run(tools.supabaseQuery, { table: "orders" });
    expect(fake.calls[1].url.searchParams.get("select")).toBe("id,user_id,person_id,status,total");
  });

  it("refuses columns the database does not report and anything that could reach other tables", async () => {
    const { calls, tools } = connect({ tables: ["orders"] });
    for (const column of ["secret", "missing", "people(*)", "status->>x", "id::text", "*"]) {
      expect(await run(tools.supabaseQuery, { table: "orders", columns: [column] })).toHaveProperty("error");
    }
    expect(calls).toHaveLength(0);
    expect(inputOf(tools.supabaseQuery).safeParse({ table: "people" }).success).toBe(false);
  });

  it("refuses to start when RLS would not protect the caller's rows", async () => {
    const refused = async (tables: string[], fake?: ReturnType<typeof fakeSupabase>) => {
      const { instructions, tools } = connect({ tables }, fake);
      const error = await Promise.resolve().then(() => instructions!(ctx)).then(() => null, (e: Error) => e.message);
      // The tools refuse too, so they are safe even outside an agent.
      await expect(run(tools.supabaseQuery, { table: tables[0] })).rejects.toThrow();
      return error;
    };

    expect(await refused(["open_notes"])).toContain("open_notes has row level security turned off");
    expect(await refused(["leaky"])).toContain("alter view leaky set (security_invoker = true)");
    expect(await refused(["stats"])).toContain("stats is a materialized view");
    expect(await refused(["hidden"])).toContain("hidden does not exist in the public schema, or the signed-in role cannot read it");
    expect(await refused(["orders"], fakeSupabase({ role: "postgres" }))).toContain('role "postgres" bypasses row level security');
    expect(await refused(["orders"], fakeSupabase({ claims: null }))).toContain("not signed in");
    expect(await refused(["orders"], fakeSupabase({ role: "anon", claims: null }))).toContain("only signed-in users can");

    const serviceJwt = `x.${btoa(JSON.stringify({ role: "service_role" }))}.y`;
    expect(await refused(["orders"], fakeSupabase({ key: serviceJwt }))).toContain("secret (service role) key");
    expect(await refused(["orders"], fakeSupabase({ key: "sb_secret_abc" }))).toContain("secret (service role) key");

    // Every problem is listed at once.
    const all = await refused(["open_notes", "leaky"]);
    expect(all).toContain("open_notes");
    expect(all).toContain("leaky");
  });

  it("explains how to add loom_describe when it is missing, and tries again on the next request", async () => {
    let installed = false;
    const client = () =>
      createClient("https://project.supabase.co", "sb_publishable_test", {
        global: {
          fetch: async (input, init) => {
            if (!installed) {
              return Response.json(
                { code: "PGRST202", message: "Could not find the function public.loom_describe(tables) in the schema cache" },
                { status: 404 },
              );
            }
            return Response.json(await describeAs(JSON.parse(String(init!.body)).tables));
          },
        },
      });
    const { instructions } = supabaseTools({ client, tables: ["orders"] });
    await expect(instructions!(ctx)).rejects.toThrow(/no loom_describe function.*supabaseDescribeSQL/);
    installed = true;
    await expect(instructions!(ctx)).resolves.toContain("- orders");
  });

  it("refuses columns listed in code that the database does not have", async () => {
    const { instructions } = connect({ tables: { orders: { columns: ["id", "secret"] } } });
    await expect(instructions!(ctx)).rejects.toThrow("orders has no column secret the signed-in role can read");
  });

  it("limits reads and writes to the caller's rows with an owner column", async () => {
    const { calls, tools, instructions } = connect({
      owner: "user_id",
      ownerId,
      tables: { orders: { write: true }, people: { owner: false } },
    });
    expect(await instructions!(ctx)).toContain("- orders: Customer orders. Already limited to the signed-in user's rows.");

    await run(tools.supabaseQuery, { table: "orders", filters: [{ column: "status", op: "eq", value: "open" }] });
    expect(calls[0].url.searchParams.get("user_id")).toBe("eq.ada");
    await run(tools.supabaseQuery, { table: "people" });
    expect(calls[1].url.searchParams.has("user_id")).toBe(false);

    await run(tools.supabaseInsert, { table: "orders", rows: [{ id: 1, status: "open" }] });
    expect(calls[2].body).toEqual([{ id: 1, status: "open", user_id: "ada" }]);
    expect(await run(tools.supabaseInsert, { table: "orders", rows: [{ id: 2, user_id: "eve" }] })).toEqual({
      error: "user_id is set by the server to the signed-in user.",
    });

    await run(tools.supabaseUpdate, { table: "orders", values: { status: "closed" }, filters: [{ column: "id", op: "eq", value: 1 }] });
    expect(calls[3].url.searchParams.get("user_id")).toBe("eq.ada");
    expect(calls[3].url.searchParams.get("id")).toBe("eq.1");
    expect(await run(tools.supabaseUpdate, { table: "orders", values: { user_id: "eve" }, filters: [{ column: "id", op: "eq", value: 1 }] })).toEqual({
      error: "user_id cannot be changed.",
    });
    expect(calls).toHaveLength(4);

    // A table without the owner column is refused unless it opts out.
    await expect(connect({ owner: "user_id", ownerId, tables: ["order_totals", "orders", "people"] }).instructions!(ctx)).resolves.toBeDefined();
    await expect(connect({ owner: "person_id", ownerId, tables: ["people"] }).instructions!(ctx)).rejects.toThrow(
      "people has no owner column person_id",
    );
  });

  it("needs ownerId to know the caller's value for owner columns", () => {
    expect(() => connect({ owner: "user_id", tables: ["orders"] })).toThrow("set ownerId(ctx)");
    expect(() => connect({ tables: { orders: { owner: "user_id" } } })).toThrow("set ownerId(ctx)");
    expect(() => connect({ owner: "user_id", tables: { orders: { owner: false } } })).not.toThrow();
  });

  it("only offers writes for tables marked writable, and updates need a filter", async () => {
    const { calls, client } = fakeSupabase([{ id: 3, status: "closed" }] as never);
    expect(Object.keys(supabaseTools({ client, tables: ["orders"] }).tools)).toEqual(["supabaseQuery"]);

    const { tools, approval } = supabaseTools({ client, tables: { orders: { write: true }, people: {} } });
    expect(approval).toEqual({ supabaseInsert: true, supabaseUpdate: true });
    expect(supabaseTools({ client, tables: { orders: { write: true } }, approveWrites: false }).approval).toBeUndefined();
    expect(inputOf(tools.supabaseInsert).safeParse({ table: "people", rows: [{ a: 1 }] }).success).toBe(false);
    expect(inputOf(tools.supabaseUpdate).safeParse({ table: "orders", values: { status: "x" }, filters: [] }).success).toBe(false);

    await run(tools.supabaseUpdate, {
      table: "orders",
      values: { status: "closed" },
      filters: [{ column: "id", op: "eq", value: 3 }],
    });
    expect(calls[0].method).toBe("PATCH");
    expect(calls[0].url.searchParams.get("id")).toBe("eq.3");
    expect(calls[0].body).toEqual({ status: "closed" });
  });

  it("returns database errors to the model instead of throwing", async () => {
    const client = () =>
      createClient("https://project.supabase.co", "sb_publishable_test", {
        global: {
          fetch: async (input, init) =>
            String(input).includes("/rpc/loom_describe")
              ? Response.json(await describeAs(JSON.parse(String(init!.body)).tables))
              : Response.json({ message: "permission denied for table orders", code: "42501" }, { status: 403 }),
        },
      });
    const { tools } = supabaseTools({ client, tables: ["orders"] });
    expect(await run(tools.supabaseQuery, { table: "orders" })).toEqual({ error: "permission denied for table orders" });
  });
});

describe("supabaseTools in an agent", () => {
  const ask = (text: string) =>
    new Request("http://x", {
      method: "POST",
      body: JSON.stringify({ id: "t", messages: [{ id: "m", role: "user", parts: [{ type: "text", text }] }] }),
    });

  it("adds the schema to the instructions, and tool names cannot clash", async () => {
    const { calls, client } = fakeSupabase({ rows: [{ id: 42, status: "shipped" }] });
    const model = replyWith("Order 42 has shipped.", {
      tool: "supabaseQuery",
      input: { table: "orders", filters: [{ column: "id", op: "eq", value: 42 }] },
    });
    const agent = defineAgent({ model, instructions: "Be brief.", connectors: [supabaseTools({ client, tables: ["orders"] })] });
    const body = await (await agent.fetch(ask("Where is 42?"))).text();
    expect(body).toContain('"status":"shipped"');
    expect(calls[0].url.searchParams.get("id")).toBe("eq.42");

    const system = JSON.stringify(model.doStreamCalls[0].prompt[0]);
    expect(system).toContain("Be brief.");
    expect(system).toContain("Database tables you can read with supabaseQuery");

    const clash = tool({ description: "x", inputSchema: z.object({}), execute: () => null });
    expect(() =>
      defineAgent({
        model: replyWith("x"),
        tools: { supabaseQuery: clash },
        connectors: [supabaseTools({ client, tables: ["orders"] })],
      }),
    ).toThrow(/clashes/);
  });

  it("answers 500 before the model runs when the connector refuses to start", async () => {
    const { client } = fakeSupabase();
    const model = replyWith("x");
    const agent = defineAgent({ model, connectors: [supabaseTools({ client, tables: ["open_notes"] })] });
    const original = console.error;
    console.error = () => {};
    try {
      const res = await agent.fetch(ask("hi"));
      expect(res.status).toBe(500);
      expect(await res.text()).toContain("row level security turned off");
    } finally {
      console.error = original;
    }
    expect(model.doStreamCalls).toHaveLength(0);
  });
});
