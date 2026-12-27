import { defineTool } from "eve/tools";
import { z } from "zod";
import { garminGet } from "#lib/garmin.js";
import { homeDate, homeTime } from "#lib/time.js";
import {
  recoveryDays,
  type DailySummaries,
  type HrvSummaries,
  type SleepSummaries,
} from "#lib/training.js";

export default defineTool({
  description:
    "Matthew's daily recovery data from Garmin: sleep, overnight HRV with his normal range, resting heart rate, stress and Body Battery. One row per day, oldest first. A night's sleep and HRV are on the date he woke up.",
  inputSchema: z.object({
    days: z.number().int().min(1).max(28).default(7).describe("Days to cover, counting today as 1."),
  }),
  async execute({ days }, ctx) {
    const range = { startDate: homeDate(days - 1), endDate: homeDate() };
    // One request first, so all three share its access token.
    const daily = await garminGet<DailySummaries>(ctx, "/usersummary-service/v2/dailysummaries", range);
    const [sleep, hrv] = await Promise.all([
      garminGet<SleepSummaries>(ctx, "/sleep-service/sleep/dailySleepSummariesByDate", range),
      garminGet<HrvSummaries>(ctx, `/hrv-service/hrv/daily/${range.startDate}/${range.endDate}`),
    ]);
    return { now: homeTime(), days: recoveryDays(daily, sleep, hrv) };
  },
});
