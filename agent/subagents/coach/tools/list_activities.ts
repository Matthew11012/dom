import { defineTool } from "eve/tools";
import { z } from "zod";
import { fetchActivities } from "#lib/coach-data.js";
import { homeTime } from "#lib/time.js";
import { weeklyTotals } from "#lib/training.js";

export default defineTool({
  description:
    "Matthew's completed activities from Garmin, oldest first, with totals per sport for each week. Weeks run Monday to Sunday, and the current week counts as 1. Multisport events are split into legs, and a session recorded on two devices counts once.",
  inputSchema: z.object({
    weeks: z.number().int().min(1).max(8).default(2).describe("Weeks to cover, counting this week as 1."),
  }),
  async execute({ weeks }, ctx) {
    const found = await fetchActivities(ctx, weeks);
    return { now: homeTime(), ...found, weeklyTotals: weeklyTotals(found.activities) };
  },
});
