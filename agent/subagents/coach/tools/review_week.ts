import { defineTool } from "eve/tools";
import { z } from "zod";
import { fetchActivities, fetchRecovery } from "#lib/coach-data.js";
import { homeDate, homeTime } from "#lib/time.js";
import { mondayOf, weekReview } from "#lib/training.js";

const WEEKS_SEARCHED = 8;

export default defineTool({
  description:
    "Everything for a review of one Monday-to-Sunday week: load and hours against the three weeks before, totals per sport, the last swim, ride and run, average sleep, HRV and resting heart rate, weeks to the race, and that week's sessions.",
  inputSchema: z.object({
    week: z.enum(["this", "last"]).default("this").describe("On a Sunday, 'this' is the week ending today."),
  }),
  async execute({ week }, ctx) {
    const today = homeDate();
    const { activities, incomplete } = await fetchActivities(ctx, WEEKS_SEARCHED);
    // On a Sunday this covers the week and the three before it. Longer ranges are untested with Garmin.
    const recovery = await fetchRecovery(ctx, 28);
    const weekOf = mondayOf(homeDate(week === "last" ? 7 : 0));
    return {
      now: homeTime(),
      weeksSearched: WEEKS_SEARCHED,
      ...weekReview(activities, recovery, weekOf, today),
      incomplete,
    };
  },
});
