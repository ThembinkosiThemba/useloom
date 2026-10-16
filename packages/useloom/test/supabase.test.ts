import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Tool } from "ai";
import { z } from "zod";
import { defineAgent, tool, type ToolContext } from "../src/index";
import { supabaseTools } from "../src/supabase";
import { replyWith } from "./helpers";

type Call = { method: string; url: URL; body: unknown; auth: string | null };

/** A real supabase-js client whose HTTP calls are captured instead of sent. */
function fakeSupabase(rows: unknown[] = [{ id: 1 }]) {
  const calls: Call[] = [];
  const client = () =>
    createClient("https://project.supabase.co", "anon-key", {
      accessToken: async () => "user-jwt",
      global: {
        fetch: async (input, init) => {
          calls.push({
            method: init?.method ?? "GET",
            url: new URL(String(input)),
            body: init?.body ? JSON.parse(String(init.body)) : undefined,
            auth: new Headers(init?.headers).get("authorization"),
          });
          return Response.json(rows);
        },
      },
    });
  return { calls, client };
}

const ctx = { user: { id: "ada" }, threadId: "t", request: new Request("http://x") } as ToolContext;

function inputOf(t: Tool) {
  return t.inputSchema as unknown as { safeParse(v: unknown): { success: boolean } };
}

/** Runs a tool as the AI SDK would, with `ctx` as its context. */
function run(t: Tool, input: unknown) {
  return t.execute!(input, { toolCallId: "call", messages: [], context: ctx });
}

describe("supabaseTools", () => {
  it("queries with the request's client, filters, ordering and a row cap", async () => {
    const { calls, client } = fakeSupabase([{ id: 7, status: "open" }]);
    const seen: unknown[] = [];
    const { tools } = supabaseTools({
      client: (c) => {
        seen.push(c.user);
        return client();
      },
      tables: { orders: { columns: ["id", "status", "total"] } },
      maxRows: 10,
    });

    const result = await run(
      tools.supabaseQuery,
      {
        table: "orders",
        columns: ["id", "status"],
        filters: [
          { column: "status", op: "eq", value: "open" },
          { column: "id", op: "in", value: [7, 8] },
        ],
        orderBy: { column: "total", ascending: false },
      },
    );

    expect(result).toEqual({ rows: [{ id: 7, status: "open" }], truncated: false });
    expect(seen).toEqual([{ id: "ada" }]);
    const { url, auth } = calls[0];
    expect(url.pathname).toBe("/rest/v1/orders");
    expect(url.searchParams.get("select")).toBe("id,status");
    expect(url.searchParams.get("status")).toBe("eq.open");
    expect(url.searchParams.get("id")).toBe("in.(7,8)");
    expect(url.searchParams.get("order")).toBe("total.desc");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(auth).toBe("Bearer user-jwt");
  });

  it("refuses columns outside the allowlist and anything that could reach other tables", async () => {
    const { calls, client } = fakeSupabase();
    const listed = supabaseTools({ client, tables: { orders: { columns: ["id"] } } }).tools;
    expect(await run(listed.supabaseQuery, { table: "orders", columns: ["secret"] })).toEqual({
      error: 'Column "secret" is not available on orders.',
    });

    const open = supabaseTools({ client, tables: ["orders"] }).tools;
    for (const column of ["customers(*)", "data->>email", "id::text", "*"]) {
      const result = await run(open.supabaseQuery, { table: "orders", columns: [column] });
      expect(result).toHaveProperty("error");
    }
    expect(calls).toHaveLength(0);

    expect(inputOf(open.supabaseQuery).safeParse({ table: "users" }).success).toBe(false);
  });

  it("only offers writes for tables marked writable, and updates need a filter", async () => {
    const { calls, client } = fakeSupabase([{ id: 3, status: "closed" }]);
    expect(Object.keys(supabaseTools({ client, tables: ["orders"] }).tools)).toEqual([
      "supabaseQuery",
    ]);

    const { tools, approval } = supabaseTools({
      client,
      tables: { orders: { write: true }, products: {} },
    });
    expect(approval).toEqual({ supabaseInsert: true, supabaseUpdate: true });
    expect(
      supabaseTools({ client, tables: { orders: { write: true } }, approveWrites: false }).approval,
    ).toBeUndefined();
    expect(inputOf(tools.supabaseInsert).safeParse({ table: "products", rows: [{ a: 1 }] }).success).toBe(false);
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
      createClient("https://project.supabase.co", "anon-key", {
        global: {
          fetch: async () =>
            Response.json({ message: "permission denied for table orders", code: "42501" }, { status: 403 }),
        },
      });
    const { tools } = supabaseTools({ client, tables: ["orders"] });
    expect(await run(tools.supabaseQuery, { table: "orders" })).toEqual({
      error: "permission denied for table orders",
    });
  });

  it("plugs into an agent, and tool names cannot clash", async () => {
    const { calls, client } = fakeSupabase([{ id: 42, status: "shipped" }]);
    const agent = defineAgent({
      model: replyWith("Order 42 has shipped.", {
        tool: "supabaseQuery",
        input: { table: "orders", filters: [{ column: "id", op: "eq", value: 42 }] },
      }),
      connectors: [supabaseTools({ client, tables: ["orders"] })],
    });
    const res = await agent.fetch(
      new Request("http://x", {
        method: "POST",
        body: JSON.stringify({
          id: "t",
          messages: [{ id: "m", role: "user", parts: [{ type: "text", text: "Where is 42?" }] }],
        }),
      }),
    );
    const body = await res.text();
    expect(body).toContain('"status":"shipped"');
    expect(calls[0].url.searchParams.get("id")).toBe("eq.42");

    const clash = tool({ description: "x", inputSchema: z.object({}), execute: () => null });
    expect(() =>
      defineAgent({
        model: replyWith("x"),
        tools: { supabaseQuery: clash },
        connectors: [supabaseTools({ client, tables: ["orders"] })],
      }),
    ).toThrow(/clashes/);
  });
});
