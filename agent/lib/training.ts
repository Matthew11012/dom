/** Pure helpers that turn Garmin responses into the activities and totals the coach reasons about. */

type Sport = "swim" | "bike" | "run" | "strength" | "other";

/** The fields Dom uses from Garmin's activity search. Any of them can be missing. */
export interface GarminActivity {
  activityId: number;
  activityName?: string | null;
  description?: string | null;
  startTimeLocal: string;
  beginTimestamp: number;
  activityType?: { typeKey?: string } | null;
  isParent?: boolean | null;
  distance?: number | null;
  duration?: number | null;
  elapsedDuration?: number | null;
  elevationGain?: number | null;
  averageHR?: number | null;
  maxHR?: number | null;
  avgPower?: number | null;
  normPower?: number | null;
  trainingStressScore?: number | null;
  intensityFactor?: number | null;
  aerobicTrainingEffect?: number | null;
  anaerobicTrainingEffect?: number | null;
  averageSwolf?: number | null;
}

export type Activity = ReturnType<typeof toActivity>;

export function sportOf(typeKey = ""): Sport {
  // Multisport transitions are named after both sports, such as "swimToBikeTransition".
  if (/transition|motor/i.test(typeKey)) return "other";
  if (/swim/i.test(typeKey)) return "swim";
  if (/cycling|biking|bike|bmx|ride/i.test(typeKey)) return "bike";
  if (/run/i.test(typeKey)) return "run";
  if (/strength/i.test(typeKey)) return "strength";
  return "other";
}

export function toActivity(raw: GarminActivity) {
  const type = raw.activityType?.typeKey ?? "unknown";
  return {
    id: String(raw.activityId),
    sport: sportOf(type),
    type,
    name: raw.activityName ?? null,
    notes: raw.description || null,
    startLocal: raw.startTimeLocal,
    minutes: round((raw.duration ?? 0) / 60),
    km: raw.distance ? round(raw.distance / 1000, 2) : null,
    climbMetres: round(raw.elevationGain),
    avgHr: round(raw.averageHR),
    maxHr: round(raw.maxHR),
    avgWatts: round(raw.avgPower),
    normalizedWatts: round(raw.normPower),
    tss: round(raw.trainingStressScore),
    intensityFactor: round(raw.intensityFactor, 2),
    aerobicEffect: round(raw.aerobicTrainingEffect, 1),
    anaerobicEffect: round(raw.anaerobicTrainingEffect, 1),
    swolf: round(raw.averageSwolf),
  };
}

/**
 * One activity per session, oldest first. A multisport event counts as its legs, not its parent.
 * A ride recorded twice, such as on the watch and the Edge, or by MyWhoosh and the watch, counts once.
 */
export function canonicalActivities(raw: GarminActivity[]): {
  activities: Activity[];
  duplicatesHidden: number;
} {
  const sessions = raw.filter((activity) => !activity.isParent);
  // The recording with power, then the longest, is the one worth keeping.
  const ranked = [...sessions].sort(
    (a, b) => Number(!!b.avgPower) - Number(!!a.avgPower) || span(b) - span(a),
  );
  const kept: GarminActivity[] = [];
  for (const activity of ranked) {
    if (!kept.some((other) => isSameSession(activity, other))) kept.push(activity);
  }
  kept.sort((a, b) => a.beginTimestamp - b.beginTimestamp);
  return { activities: kept.map(toActivity), duplicatesHidden: sessions.length - kept.length };
}

/** Same sport, and the two recordings share at least 80% of the longer one. */
function isSameSession(a: GarminActivity, b: GarminActivity): boolean {
  if (sportOf(a.activityType?.typeKey) !== sportOf(b.activityType?.typeKey)) return false;
  const shared =
    Math.min(a.beginTimestamp + span(a), b.beginTimestamp + span(b)) -
    Math.max(a.beginTimestamp, b.beginTimestamp);
  return shared > 0 && shared >= 0.8 * Math.max(span(a), span(b));
}

function span(activity: GarminActivity): number {
  return (activity.elapsedDuration ?? activity.duration ?? 0) * 1000;
}

/** Totals per sport for each Monday-to-Sunday week, so the model never does the adding up. */
export function weeklyTotals(activities: Activity[]) {
  const groups = Map.groupBy(activities, (a) => `${mondayOf(a.startLocal.slice(0, 10))} ${a.sport}`);
  return [...groups].map(([key, group]) => {
    const [weekOf, sport] = key.split(" ");
    const scored = group.filter((a) => a.tss !== null);
    return {
      weekOf,
      sport,
      sessions: group.length,
      hours: round(sum(group.map((a) => a.minutes ?? 0)) / 60, 1),
      km: round(sum(group.map((a) => a.km ?? 0)), 1),
      tss: scored.length > 0 ? sum(scored.map((a) => a.tss ?? 0)) : null,
      sessionsWithTss: scored.length,
    };
  });
}

/** The Monday on or before a YYYY-MM-DD date. */
export function mondayOf(date: string): string {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day.toISOString().slice(0, 10);
}

export interface DailySummaries {
  data?: {
    calendarDate: string;
    heartRate?: { restingValue?: number } | null;
    stress?: { avgLevel?: number } | null;
    bodyBattery?: { minValue?: number; maxValue?: number; latestValue?: number } | null;
  }[];
}

export type SleepSummaries = {
  calendarDate: string;
  sleepTimeSeconds?: number | null;
  sleepWindowConfirmed?: boolean | null;
  sleepQualityTypePK?: string | null;
  awakeCount?: number | null;
}[];

export interface HrvSummaries {
  hrvSummaries?: {
    calendarDate: string;
    lastNightAvg?: number | null;
    weeklyAvg?: number | null;
    status?: string | null;
    baseline?: { balancedLow?: number; balancedUpper?: number } | null;
  }[];
}

/** Joins the three health feeds into one row per day. A gap in one feed stays null. */
export function recoveryDays(
  daily: DailySummaries | null,
  sleep: SleepSummaries | null,
  hrv: HrvSummaries | null,
) {
  const days = new Map((daily?.data ?? []).map((d) => [d.calendarDate, d]));
  const nights = new Map((sleep ?? []).map((d) => [d.calendarDate, d]));
  const hrvs = new Map((hrv?.hrvSummaries ?? []).map((d) => [d.calendarDate, d]));
  return [...new Set([...days.keys(), ...nights.keys(), ...hrvs.keys()])].sort().map((date) => {
    const day = days.get(date);
    const night = nights.get(date);
    const variability = hrvs.get(date);
    return {
      date,
      restingHr: day?.heartRate?.restingValue ?? null,
      stress: day?.stress?.avgLevel ?? null,
      bodyBatteryHigh: day?.bodyBattery?.maxValue ?? null,
      bodyBatteryLatest: day?.bodyBattery?.latestValue ?? null,
      sleepHours: night?.sleepTimeSeconds ? round(night.sleepTimeSeconds / 3600, 1) : null,
      sleepQuality: night?.sleepQualityTypePK ?? null,
      hrvLastNight: variability?.lastNightAvg ?? null,
      hrvWeekAvg: variability?.weeklyAvg ?? null,
      hrvNormalLow: variability?.baseline?.balancedLow ?? null,
      hrvNormalHigh: variability?.baseline?.balancedUpper ?? null,
      hrvStatus: variability?.status ?? null,
    };
  });
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function round(value: number | null | undefined, digits = 0): number | null {
  return value == null ? null : Number(value.toFixed(digits));
}
