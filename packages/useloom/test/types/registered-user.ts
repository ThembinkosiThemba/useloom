// Type tests for a registered user type. Checked by `tsc -p test/types` (part of `pnpm typecheck`),
// in its own project because registering a user changes the types for the whole compilation.
import { MockLanguageModelV4 } from "ai/test";
import { defineAgent, tool, type ToolContext } from "useloom";
import { z } from "zod";

declare module "useloom" {
  interface Register {
    user: { id: string; role: "admin" | "member" };
  }
}

const model = new MockLanguageModelV4();

// context.user is the registered user, and never null.
tool({
  description: "Role of the caller",
  inputSchema: z.object({}),
  execute: async (_input, { context }) => context.user.role,
});

tool({
  description: "Team of the caller",
  inputSchema: z.object({}),
  execute: async (_input, { context }) => {
    // @ts-expect-error the registered user has no team
    return context.user.team;
  },
});

defineAgent({
  model,
  auth: () => ({ id: "u1", role: "admin" }),
  access: { refund: (user) => user.role === "admin" },
  approval: { refund: (_input, ctx) => ctx.user.role !== "admin" },
});

// @ts-expect-error auth is required once a user type is registered
defineAgent({ model });

defineAgent({
  model,
  // @ts-expect-error auth must return the registered user
  auth: () => ({ id: "u1" }),
});

export const role: ToolContext["user"]["role"] = "member";
