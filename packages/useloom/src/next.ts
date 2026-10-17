import type { Agent } from "./agent";
import { createAgentHandler } from "./handler";

type RouteContext = { params: Promise<{ name: string }> };

/**
 * One route for every agent. In `app/api/agents/[name]/route.ts`:
 *
 *   export const { GET, POST, DELETE } = createRouteHandler(agents);
 */
export function createRouteHandler(agents: Record<string, Agent>) {
  const serve = createAgentHandler(agents);
  async function handle(request: Request, { params }: RouteContext) {
    return serve(request, (await params).name);
  }
  return { GET: handle, POST: handle, DELETE: handle };
}
