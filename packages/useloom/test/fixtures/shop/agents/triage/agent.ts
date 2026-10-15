import { defineAgent } from "useloom";
import { replyWith } from "../../../../helpers";

export default defineAgent({ model: replyWith("Routing you now."), instructions: "Triage requests." });
