import { schedules } from "eve/schedules";
import { defineTool } from "eve/tools";
import { z } from "zod";
import weeklyReview from "../schedules/weekly-review.js";
import { REVIEW_CRON, REVIEW_SCHEDULE } from "#lib/weekly-review.js";

export default defineTool({
  description:
    "Turn Matthew's automatic weekly training review on or off, or check whether it is on. When on, it is texted to him on Sundays at about 6pm.",
  inputSchema: z.object({ action: z.enum(["on", "off", "status"]) }),
  outputSchema: z.object({ on: z.boolean() }),
  async execute({ action }) {
    const client = await schedules(weeklyReview);
    const { data } = await client.list({ limit: 100 });
    if (action === "status") return { on: data.length > 0 };
    if (action === "off") {
      for (const { name } of data) await client.delete(name);
      return { on: false };
    }
    if (data.length === 0) {
      await client.create({
        name: REVIEW_SCHEDULE,
        expression: { type: "cron", cron: REVIEW_CRON, timezone: "Australia/Brisbane" },
        payload: {},
      });
    }
    return { on: true };
  },
});
