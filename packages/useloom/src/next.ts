import type { Agent } from "./agent";

type RouteContext = { params: Promise<{ name: string }> };

/**
 * One route for every agent. In `app/api/agents/[name]/route.ts`:
 *
 *   export const { GET, POST, DELETE } = createRouteHandler({ support });
 */
export function createRouteHandler(agents: Record<string, Agent>) {
  async function handle(request: Request, { params }: RouteContext) {
    const { name } = await params;
    const agent = Object.hasOwn(agents, name) ? agents[name] : undefined;
    if (!agent) {
      return Response.json({ error: `No agent named "${name}"` }, { status: 404 });
    }
    return agent.fetch(request);
  }
  return { GET: handle, POST: handle, DELETE: handle };
}
