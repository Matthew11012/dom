import { defineTool } from "eve/tools";
import { z } from "zod";
import { garminGet } from "#lib/garmin.js";
import { cleanField } from "#lib/mail.js";
import { homeDate, homeTime } from "#lib/time.js";
import { canonicalActivities, mondayOf, weeklyTotals, type GarminActivity } from "#lib/training.js";

const LIMIT = 200;

export default defineTool({
  description:
    "Matthew's completed activities from Garmin, oldest first, with totals per sport for each week. Weeks run Monday to Sunday, and the current week counts as 1. Multisport events are split into legs, and a session recorded on two devices counts once.",
  inputSchema: z.object({
    weeks: z.number().int().min(1).max(8).default(2).describe("Weeks to cover, counting this week as 1."),
  }),
  async execute({ weeks }, ctx) {
    const today = homeDate();
    const from = mondayOf(homeDate((weeks - 1) * 7));
    const raw =
      (await garminGet<GarminActivity[]>(ctx, "/activitylist-service/activities/search/activities", {
        startDate: from,
        endDate: today,
        limit: String(LIMIT),
        // Legs of a brick or race, instead of only the combined parent.
        excludeChildren: "false",
      })) ?? [];
    const { activities, duplicatesHidden } = canonicalActivities(raw);
    return {
      now: homeTime(),
      from,
      to: today,
      weeklyTotals: weeklyTotals(activities),
      activities: activities.map((activity) => ({
        ...activity,
        name: activity.name && cleanField(activity.name, 100),
        notes: activity.notes && cleanField(activity.notes, 300),
      })),
      duplicatesHidden,
      // Newest come first from Garmin, so hitting the limit loses the oldest.
      incomplete: raw.length >= LIMIT,
    };
  },
});
