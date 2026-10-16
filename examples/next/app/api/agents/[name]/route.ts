import { createRouteHandler } from "useloom/next";
import { agents } from "@/.loom/agents";

export const { GET, POST, DELETE } = createRouteHandler(agents);
