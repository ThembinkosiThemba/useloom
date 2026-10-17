import type { Agent } from "./agent";
import { createAgentHandler } from "./handler";

type HandlerContext = { request: Request; params: { name: string } };

/**
 * One server route for every agent, for TanStack Start. In `src/routes/api/agents/$name.ts`:
 *
 *   export const Route = createFileRoute("/api/agents/$name")({
 *     server: { handlers: createRouteHandler(agents) },
 *   });
 */
export function createRouteHandler(agents: Record<string, Agent>) {
  const serve = createAgentHandler(agents);
  function handle({ request, params }: HandlerContext) {
    return serve(request, params.name);
  }
  return { GET: handle, POST: handle, DELETE: handle };
}
