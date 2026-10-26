// Type tests for a registered user type. Checked by `tsc -p test/types` (part of `pnpm typecheck`),
// in its own project because registering a user changes the types for the whole compilation.
import { MockLanguageModelV4 } from "ai/test";
import { defineAgent, tool, type ToolContext } from "useloom";
import { z } from "zod";

declare module "useloom" {
  interface Register {
    // No id required: the app decides what a caller is.
    user: { userId: string; workspaceId: string; role: "admin" | "member" };
    state: { runId: string };
  }
}

const model = new MockLanguageModelV4();

// context.user is the registered user, and never null; context.state is the registered state.
tool({
  description: "Role of the caller",
  inputSchema: z.object({}),
  execute: async (_input, { context }) => `${context.user.role} ${context.state.runId}`,
});

tool({
  description: "Unknown state",
  inputSchema: z.object({}),
  execute: async (_input, { context }) => {
    // @ts-expect-error the registered state has no sandbox
    return context.state.sandbox;
  },
});

tool({
  description: "Team of the caller",
  inputSchema: z.object({}),
  execute: async (_input, { context }) => {
    // @ts-expect-error the registered user has no team
    return context.user.team;
  },
});

const member = { userId: "u1", workspaceId: "w1", role: "admin" } as const;

defineAgent({
  auth: () => member,
  state: () => ({ runId: "r1" }),
  owner: (user) => `${user.workspaceId}:${user.userId}`,
  access: { refund: (user) => user.role === "admin" },
  approval: { refund: (_input, ctx) => ctx.user.role !== "admin" && ctx.state.runId !== "" },
  model: (ctx) => (ctx.user.role === "admin" ? model : model),
  onEnd: (event, ctx) => void [event.status, ctx.state.runId],
});

// @ts-expect-error auth and state are required once their types are registered
defineAgent({ model });

// @ts-expect-error state is required once a state type is registered
defineAgent({ model, auth: () => member });

defineAgent({
  model,
  // @ts-expect-error auth must return the registered user
  auth: () => ({ id: "u1" }),
  state: () => ({ runId: "r1" }),
});

defineAgent({
  model,
  auth: () => member,
  // @ts-expect-error state must return the registered state
  state: () => ({ run: "r1" }),
});

// run() takes the registered user.
declare const agent: ReturnType<typeof defineAgent>;
void agent.run({ user: member, message: "Brief me." });
// @ts-expect-error run() needs a registered user, not any object
void agent.run({ user: { id: "u1" }, message: "Brief me." });

export const role: ToolContext["user"]["role"] = "member";
export const runId: ToolContext["state"]["runId"] = "r1";
