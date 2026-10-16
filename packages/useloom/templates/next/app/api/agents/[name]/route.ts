import { createRouteHandler } from "useloom/next";
import { agents } from "@/.loom/agents";

// One route serves every agent in agents/.
export const { GET, POST, DELETE } = createRouteHandler(agents);
