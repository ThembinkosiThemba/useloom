import { tool } from "useloom";
import { z } from "zod";

export default tool({
  description: "Get the current local time in an IANA time zone",
  inputSchema: z.object({ timeZone: z.string().describe('IANA zone, e.g. "Africa/Johannesburg"') }),
  execute: async ({ timeZone }) => {
    try {
      const time = new Intl.DateTimeFormat("en-GB", {
        timeZone,
        dateStyle: "full",
        timeStyle: "short",
      }).format(new Date());
      return { timeZone, time };
    } catch {
      return { error: `Unknown time zone "${timeZone}"` };
    }
  },
});
