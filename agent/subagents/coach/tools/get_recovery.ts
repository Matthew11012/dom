import { defineTool } from "eve/tools";
import { z } from "zod";
import { fetchRecovery } from "#lib/coach-data.js";
import { homeTime } from "#lib/time.js";

export default defineTool({
  description:
    "Matthew's daily recovery data from Garmin: sleep, overnight HRV with his normal range, resting heart rate, stress and Body Battery. One row per day, oldest first. A night's sleep and HRV are on the date he woke up.",
  inputSchema: z.object({
    days: z.number().int().min(1).max(28).default(7).describe("Days to cover, counting today as 1."),
  }),
  async execute({ days }, ctx) {
    return { now: homeTime(), days: await fetchRecovery(ctx, days) };
  },
});
