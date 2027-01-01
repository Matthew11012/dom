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
  activityTrainingLoad?: number | null;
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
    load: round(raw.activityTrainingLoad),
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
  const kept = mergeRecordings(raw);
  return {
    activities: kept.map(toActivity),
    duplicatesHidden: raw.filter((activity) => !activity.isParent).length - kept.length,
  };
}

/** The same as `canonicalActivities`, but keeps Garmin's own fields. */
function mergeRecordings(raw: GarminActivity[]): GarminActivity[] {
  const sessions = raw.filter((activity) => !activity.isParent);
  // The recording with power, then the longest, is the one worth keeping.
  const ranked = [...sessions].sort(
    (a, b) => Number(!!b.avgPower) - Number(!!a.avgPower) || span(b) - span(a),
  );
  const kept: GarminActivity[] = [];
  for (const activity of ranked) {
    const same = kept.find((other) => isSameSession(activity, other));
    // An imported ride, such as one from MyWhoosh, can have power but no Garmin load. Use the watch's.
    if (same) same.activityTrainingLoad ??= activity.activityTrainingLoad;
    else kept.push({ ...activity });
  }
  return kept.sort((a, b) => a.beginTimestamp - b.beginTimestamp);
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
    return { weekOf, sport, ...totals(group), km: round(sum(group.map((a) => a.km ?? 0)), 1) };
  });
}

/** Load is null when no session has one, so a missing load never reads as an easy week. */
function totals(group: Activity[]) {
  const scored = group.filter((a) => a.load !== null);
  return {
    sessions: group.length,
    hours: round(sum(group.map((a) => a.minutes ?? 0)) / 60, 1),
    load: scored.length > 0 || group.length === 0 ? sum(scored.map((a) => a.load ?? 0)) : null,
    sessionsWithLoad: scored.length,
  };
}

const RACE_DATE = "2027-06-13";
const PREVIOUS_WEEKS = 3;

/** One Monday-to-Sunday week against the three before it, worked out here so the model never does. */
export function weekReview(activities: Activity[], recovery: RecoveryDay[], weekOf: string, today: string) {
  const sunday = addDays(weekOf, 6);
  const upTo = today < sunday ? today : sunday;
  const inWeek = (monday: string) => activities.filter((a) => mondayOf(dateOf(a)) === monday);
  const recoveryIn = (from: string, to: string) => recovery.filter((d) => d.date >= from && d.date <= to);

  const sessions = inWeek(weekOf);
  const previousWeeks = Array.from({ length: PREVIOUS_WEEKS }, (_, i) => {
    const monday = addDays(weekOf, -7 * (PREVIOUS_WEEKS - i));
    return { weekOf: monday, ...totals(inWeek(monday)) };
  });
  return {
    weekOf,
    inProgress: today < sunday,
    weeksToRace: Math.round(daysBetween(upTo, RACE_DATE) / 7),
    total: totals(sessions),
    bySport: weeklyTotals(sessions),
    previousWeeks,
    // An average of partly missing loads would look like a jump in training, so leave it out.
    previousAverage: {
      hours: average(previousWeeks.map((w) => w.hours), 1),
      load: previousWeeks.every((w) => w.sessionsWithLoad === w.sessions)
        ? average(previousWeeks.map((w) => w.load))
        : null,
    },
    lastSession: (["swim", "bike", "run"] as const).map((sport) => {
      const last = activities.findLast((a) => a.sport === sport && dateOf(a) <= upTo);
      // No date: given both, the model did its own subtraction and got the date wrong.
      return { sport, daysAgo: last ? daysBetween(dateOf(last), upTo) : null };
    }),
    recovery: {
      thisWeek: recoveryAverages(recoveryIn(weekOf, sunday)),
      previousWeeks: recoveryAverages(recoveryIn(addDays(weekOf, -7 * PREVIOUS_WEEKS), addDays(weekOf, -1))),
    },
    // The highest load, or the longest session when none has a load.
    highlight:
      sessions.toSorted((a, b) => (b.load ?? -1) - (a.load ?? -1) || (b.minutes ?? 0) - (a.minutes ?? 0))[0] ??
      null,
    sessions,
  };
}

function recoveryAverages(days: RecoveryDay[]) {
  const latest = days.findLast((d) => d.hrvNormalLow !== null);
  return {
    nightsWithSleep: days.filter((d) => d.sleepHours !== null).length,
    sleepHours: average(days.map((d) => d.sleepHours), 1),
    hrv: average(days.map((d) => d.hrvLastNight)),
    hrvNormalLow: latest?.hrvNormalLow ?? null,
    hrvNormalHigh: latest?.hrvNormalHigh ?? null,
    restingHr: average(days.map((d) => d.restingHr)),
  };
}

/** Mean of the values that exist. */
function average(values: (number | null)[], digits = 0): number | null {
  const known = values.filter((value) => value !== null);
  return known.length > 0 ? round(sum(known) / known.length, digits) : null;
}

function dateOf(activity: Activity): string {
  return activity.startLocal.slice(0, 10);
}

function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): number {
  return (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;
}

/** When a session started and ended, in epoch milliseconds. */
export type Span = [start: number, end: number];

const MIN_DEBRIEF_MINUTES = 10;
const MAX_DEBRIEF_AGE = 18 * 3_600_000;
const BRICK_GAP = 30 * 60_000;

export function spanOf(activity: GarminActivity): Span {
  return [activity.beginTimestamp, activity.beginTimestamp + span(activity)];
}

/** Swims, rides, runs and strength work of 10 minutes or more. Walks and brick transitions don't count. */
function debriefable(raw: GarminActivity[]): GarminActivity[] {
  return mergeRecordings(raw).filter(
    (a) => sportOf(a.activityType?.typeKey) !== "other" && (a.duration ?? 0) >= MIN_DEBRIEF_MINUTES * 60,
  );
}

/**
 * Sessions that ended after `since` and haven't had a debrief. They are compared by time, not id,
 * because the Edge's copy of a ride can arrive after the watch's. Old ones are left out, so a Garmin
 * outage isn't followed by a pile of late texts.
 */
export function newSessions(raw: GarminActivity[], since: number, debriefed: Span[], now: number) {
  const after = Math.max(since, now - MAX_DEBRIEF_AGE);
  return debriefable(raw).filter((activity) => {
    const [start, end] = spanOf(activity);
    const covered = debriefed.some(
      ([from, to]) => Math.min(end, to) - Math.max(start, from) >= 0.5 * Math.min(end - start, to - from),
    );
    return end > after && !covered;
  });
}

/** The sessions with these ids. Without ids, the latest session and the rest of its brick. */
export function sessionsToDebrief(raw: GarminActivity[], ids?: string[]): GarminActivity[] {
  if (ids?.length) {
    const wanted = raw.filter((a) => ids.includes(String(a.activityId)));
    // An id can belong to a recording that has since been merged into a better one.
    return mergeRecordings(raw).filter((kept) =>
      wanted.some((a) => a.activityId === kept.activityId || isSameSession(a, kept)),
    );
  }
  const sessions = debriefable(raw);
  let first = sessions.length - 1;
  while (first > 0 && spanOf(sessions[first]!)[0] - spanOf(sessions[first - 1]!)[1] <= BRICK_GAP) first--;
  return sessions.slice(Math.max(first, 0));
}

const SIMILAR_LIMIT = 6;

/** One session against the earlier ones in `activities`, worked out here so the model never does. */
export function compareSession(session: Activity, activities: Activity[]) {
  const earlier = activities.filter((a) => a.startLocal < session.startLocal);
  const sameSport = earlier.filter((a) => a.sport === session.sport);
  const minutes = session.minutes ?? 0;
  const similar = sameSport
    .filter((a) => (a.minutes ?? 0) >= 0.7 * minutes && (a.minutes ?? 0) <= 1.4 * minutes)
    .slice(-SIMILAR_LIMIT);
  const daysSince = (last: Activity | undefined) =>
    last ? daysBetween(dateOf(last), dateOf(session)) : null;
  const { load } = session;
  return {
    session: { ...session, pace: paceOf([session]) },
    similarSessions: typical(similar),
    allOfThisSport: typical(sameSport),
    daysSince: {
      sameSport: daysSince(sameSport.at(-1)),
      longerOfThisSport: daysSince(sameSport.findLast((a) => (a.minutes ?? 0) >= minutes)),
      higherLoadAnySport: load === null ? null : daysSince(earlier.findLast((a) => (a.load ?? 0) >= load)),
    },
  };
}

function typical(group: Activity[]) {
  return {
    sessions: group.length,
    minutes: average(group.map((a) => a.minutes)),
    km: average(group.map((a) => a.km), 1),
    climbMetres: average(group.map((a) => a.climbMetres)),
    load: average(group.map((a) => a.load)),
    avgHr: average(group.map((a) => a.avgHr)),
    avgWatts: average(group.map((a) => a.avgWatts)),
    normalizedWatts: average(group.map((a) => a.normalizedWatts)),
    pace: paceOf(group),
  };
}

/** Average pace of runs or swims of one sport, such as "5:42 per km". Null for rides, or without a distance. */
function paceOf(group: Activity[]): string | null {
  const measured = group.filter((a) => a.km && a.minutes);
  const sport = measured[0]?.sport;
  if (sport !== "run" && sport !== "swim") return null;
  const perKm = (sum(measured.map((a) => a.minutes!)) * 60) / sum(measured.map((a) => a.km!));
  const seconds = Math.round(sport === "swim" ? perKm / 10 : perKm);
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return `${clock} per ${sport === "swim" ? "100 m" : "km"}`;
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

export type RecoveryDay = ReturnType<typeof recoveryDays>[number];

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
