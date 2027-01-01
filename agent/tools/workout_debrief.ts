import { schedules } from "eve/schedules";
import { defineTool } from "eve/tools";
import { z } from "zod";
import workoutDebrief from "../schedules/workout-debrief.js";
import { DEBRIEF_CRON, DEBRIEF_SCHEDULE } from "#lib/debrief.js";

export default defineTool({
  description:
    "Turn Matthew's automatic workout debriefs on or off, or check whether they are on. When on, he gets a text after each swim, ride, run or strength session, usually within half an hour of it reaching Garmin.",
  inputSchema: z.object({ action: z.enum(["on", "off", "status"]) }),
  outputSchema: z.object({ on: z.boolean() }),
  async execute({ action }) {
    const client = await schedules(workoutDebrief);
    const { data } = await client.list({ limit: 100 });
    if (action === "status") return { on: data.length > 0 };
    if (action === "off") {
      for (const { name } of data) await client.delete(name);
      return { on: false };
    }
    if (data.length === 0) {
      await client.create({
        name: DEBRIEF_SCHEDULE,
        expression: { type: "cron", cron: DEBRIEF_CRON, timezone: "Australia/Brisbane" },
        payload: {},
      });
    }
    return { on: true };
  },
});
