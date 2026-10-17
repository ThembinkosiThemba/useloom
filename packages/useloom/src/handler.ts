import type { Agent } from "./agent";

/** Serves a request for the named agent. Answers 404 for a name that is not in `agents`. */
export type AgentHandler = (request: Request, name: string) => Promise<Response>;

/**
 * One handler for every agent, for any server that speaks `Request` and `Response`
 * (Hono, Workers, Bun, Express adapters). Route `/api/agents/:name` to it:
 *
 *   const handle = createAgentHandler(agents);
 *   app.all("/api/agents/:name", (c) => handle(c.req.raw, c.req.param("name")));
 */
export function createAgentHandler(agents: Record<string, Agent>): AgentHandler {
  return async (request, name) => {
    const agent = Object.hasOwn(agents, name) ? agents[name] : undefined;
    if (!agent) {
      return Response.json({ error: `No agent named "${name}"` }, { status: 404 });
    }
    return agent.fetch(request);
  };
}
