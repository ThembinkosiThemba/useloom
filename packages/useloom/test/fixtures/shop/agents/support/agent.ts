import { defineAgent } from "useloom";
import { replyWith } from "../../../../helpers";

export default defineAgent({ model: replyWith("Order 42 has shipped.", { tool: "lookupOrder", input: { id: "42" } }) });
