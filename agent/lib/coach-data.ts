import { garminGet, type GarminCaller } from "#lib/garmin.js";
import { cleanField } from "#lib/mail.js";
import { homeDate } from "#lib/time.js";
import {
  canonicalActivities,
  mondayOf,
  recoveryDays,
  type DailySummaries,
  type GarminActivity,
  type HrvSummaries,
  type SleepSummaries,
} from "#lib/training.js";

const LIMIT = 200;

/** Sessions from the Monday `weeks - 1` weeks ago up to today, oldest first. */
export async function fetchActivities(ctx: GarminCaller, weeks: number) {
  const to = homeDate();
  const from = mondayOf(homeDate((weeks - 1) * 7));
  const raw =
    (await garminGet<GarminActivity[]>(ctx, "/activitylist-service/activities/search/activities", {
      startDate: from,
      endDate: to,
      limit: String(LIMIT),
      // Legs of a brick or race, instead of only the combined parent.
      excludeChildren: "false",
    })) ?? [];
  const { activities, duplicatesHidden } = canonicalActivities(raw);
  return {
    from,
    to,
    activities: activities.map((activity) => ({
      ...activity,
      name: activity.name && cleanField(activity.name, 100),
      notes: activity.notes && cleanField(activity.notes, 300),
    })),
    duplicatesHidden,
    // Newest come first from Garmin, so hitting the limit loses the oldest.
    incomplete: raw.length >= LIMIT,
  };
}

/** One row per day, oldest first, counting today as 1. */
export async function fetchRecovery(ctx: GarminCaller, days: number) {
  const range = { startDate: homeDate(days - 1), endDate: homeDate() };
  // One request first, so all three share its access token.
  const daily = await garminGet<DailySummaries>(ctx, "/usersummary-service/v2/dailysummaries", range);
  const [sleep, hrv] = await Promise.all([
    garminGet<SleepSummaries>(ctx, "/sleep-service/sleep/dailySleepSummariesByDate", range),
    garminGet<HrvSummaries>(ctx, `/hrv-service/hrv/daily/${range.startDate}/${range.endDate}`),
  ]);
  return recoveryDays(daily, sleep, hrv);
}
