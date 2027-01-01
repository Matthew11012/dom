import { defineTool } from "eve/tools";
import { z } from "zod";
import { searchActivities, withCleanText } from "#lib/coach-data.js";
import { markDebriefed } from "#lib/debrief-store.js";
import { homeDate, homeTime } from "#lib/time.js";
import {
  canonicalActivities,
  compareSession,
  mondayOf,
  sessionsToDebrief,
  spanOf,
  toActivity,
  weeklyTotals,
} from "#lib/training.js";

const WEEKS_COMPARED = 6;

export default defineTool({
  description:
    "Everything for a debrief of one finished session or brick: its figures, his averages for similar sessions and for all sessions of that sport in the six weeks before, how long since a longer or harder one, and this week's totals so far.",
  inputSchema: z.object({
    activityIds: z
      .array(z.string())
      .max(10)
      .optional()
      .describe("Garmin activity ids. Leave out for his latest session."),
  }),
  async execute({ activityIds }, ctx) {
    const today = homeDate();
    const raw = await searchActivities(ctx, homeDate(WEEKS_COMPARED * 7 + 1), today);
    const chosen = sessionsToDebrief(raw, activityIds);
    const activities = canonicalActivities(raw).activities.map(withCleanText);
    await markDebriefed(chosen.map(spanOf), ctx.abortSignal);
    return {
      now: homeTime(),
      weeksCompared: WEEKS_COMPARED,
      sessions: chosen.map((session) => ({
        endedMinutesAgo: Math.round((Date.now() - spanOf(session)[1]) / 60_000),
        ...compareSession(withCleanText(toActivity(session)), activities),
      })),
      weekSoFar: weeklyTotals(activities.filter((a) => a.startLocal.slice(0, 10) >= mondayOf(today))),
    };
  },
});
