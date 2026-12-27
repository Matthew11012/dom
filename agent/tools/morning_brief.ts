import { schedules } from "eve/schedules";
import { defineTool } from "eve/tools";
import { z } from "zod";
import brief from "../schedules/brief.js";
import { BRIEF_CRON } from "#lib/brief.js";

export default defineTool({
  description:
    "Turn Matthew's automatic morning brief on or off, or check whether it is on. When on, it is texted to him each morning once Garmin has his sleep, or just after 9am if there is none.",
  inputSchema: z.object({ action: z.enum(["on", "off", "status"]) }),
  outputSchema: z.object({ on: z.boolean() }),
  async execute({ action }) {
    const client = await schedules(brief);
    const { data } = await client.list({ limit: 100 });
    if (action === "status") return { on: data.length > 0 };
    if (action === "off") {
      for (const { name } of data) await client.delete(name);
      return { on: false };
    }
    if (data.length === 0) {
      await client.create({
        name: "morning-brief",
        expression: { type: "cron", cron: BRIEF_CRON, timezone: "Australia/Brisbane" },
        payload: {},
      });
    }
    return { on: true };
  },
});
