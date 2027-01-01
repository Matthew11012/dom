import type { ToolStub } from "eve/evals";

const ride = {
  id: "1",
  sport: "bike",
  type: "road_biking",
  name: "Mt Coot-tha bunch",
  notes: null,
  startLocal: "2026-12-19 05:30:00",
  minutes: 214,
  km: 92.4,
  climbMetres: 1130,
  avgHr: 141,
  maxHr: 176,
  avgWatts: 138,
  normalizedWatts: 167,
  load: 212,
  tss: 203,
  intensityFactor: 0.75,
  aerobicEffect: 4.1,
  anaerobicEffect: 1.2,
  swolf: null,
};

/** Replaces Garmin with fake data. Evals never touch the real account. */
export const fakeGarmin: ToolStub[] = [
  {
    id: "activities",
    tool: "coach/list_activities",
    outcome: {
      response: {
        now: "Wednesday 23 December 2026 at 07:00",
        from: "2026-12-14",
        to: "2026-12-23",
        weeklyTotals: [
          { weekOf: "2026-12-14", sport: "bike", sessions: 1, hours: 3.6, km: 92.4, load: 212, sessionsWithLoad: 1 },
        ],
        activities: [ride],
        duplicatesHidden: 0,
        incomplete: false,
      },
    },
  },
  {
    id: "recovery",
    tool: "coach/get_recovery",
    outcome: {
      response: {
        now: "Wednesday 23 December 2026 at 07:00",
        days: [22, 23].map((day) => ({
          date: `2026-12-${day}`,
          restingHr: 47,
          stress: 24,
          bodyBatteryHigh: 92,
          bodyBatteryLatest: 90,
          sleepHours: 7.9,
          sleepQuality: "good",
          hrvLastNight: 71,
          hrvWeekAvg: 69,
          hrvNormalLow: 60,
          hrvNormalHigh: 78,
          hrvStatus: "BALANCED",
        })),
      },
    },
  },
];

const expired = {
  throw: {
    message:
      "Garmin rejected the API key, so it has probably expired. Matthew needs to create a new one in Garmin Connect and update GARMIN_PERSONAL_API_KEY.",
  },
};

export const expiredGarmin: ToolStub[] = [
  { id: "activities", tool: "coach/list_activities", outcome: expired },
  { id: "recovery", tool: "coach/get_recovery", outcome: expired },
  { id: "review", tool: "coach/review_week", outcome: expired },
];

const airportRide = {
  ...ride,
  id: "3", name: "Airport Chop Ride", startLocal: "2026-12-26 05:11:00", minutes: 91, km: 50, climbMetres: 94, avgHr: 153, load: 194, tss: 108,
};

/** A bike-only week: the last run was 13 days ago and there is no swim. */
export const fakeReview: ToolStub = {
  id: "review",
  tool: "coach/review_week",
  outcome: {
    response: {
      now: "Sunday 27 December 2026 at 18:00",
      weeksSearched: 8,
      weekOf: "2026-12-21",
      inProgress: false,
      weeksToRace: 24,
      total: { sessions: 2, hours: 4.1, load: 318, sessionsWithLoad: 2 },
      bySport: [
        { weekOf: "2026-12-21", sport: "bike", sessions: 2, hours: 4.1, load: 318, sessionsWithLoad: 2, km: 114.1 },
      ],
      previousWeeks: [
        { weekOf: "2026-11-30", sessions: 6, hours: 11.1, load: 742, sessionsWithLoad: 6 },
        { weekOf: "2026-12-07", sessions: 5, hours: 7.5, load: 496, sessionsWithLoad: 5 },
        { weekOf: "2026-12-14", sessions: 6, hours: 5, load: 367, sessionsWithLoad: 6 },
      ],
      previousAverage: { hours: 7.9, load: 535 },
      lastSession: [
        { sport: "swim", daysAgo: null },
        { sport: "bike", daysAgo: 1 },
        { sport: "run", daysAgo: 13 },
      ],
      recovery: {
        thisWeek: { nightsWithSleep: 7, sleepHours: 7.2, hrv: 69, hrvNormalLow: 60, hrvNormalHigh: 78, restingHr: 48 },
        previousWeeks: { nightsWithSleep: 21, sleepHours: 7, hrv: 67, hrvNormalLow: 60, hrvNormalHigh: 78, restingHr: 48 },
      },
      highlight: airportRide,
      sessions: [
        { ...ride, id: "2", name: "Christmas morning ride", startLocal: "2026-12-25 05:54:00", minutes: 153, km: 64.1, climbMetres: 421, avgHr: 126, load: 124, tss: 96 },
        airportRide,
      ],
      incomplete: false,
    },
  },
};

/** A ride at the same heart rate as similar ones, with more power. */
export const fakeDebrief = (endedMinutesAgo = 28): ToolStub => ({
  id: "debrief",
  tool: "coach/debrief_session",
  outcome: {
    response: {
      now: "Saturday 26 December 2026 at 07:10",
      weeksCompared: 6,
      sessions: [
        {
          endedMinutesAgo,
          session: { ...airportRide, normalizedWatts: 186, pace: null },
          similarSessions: {
            sessions: 5, minutes: 88, km: 44.8, climbMetres: 110, load: 151, avgHr: 153, avgWatts: 142, normalizedWatts: 171, pace: null,
          },
          allOfThisSport: {
            sessions: 14, minutes: 112, km: 53.1, climbMetres: 380, load: 148, avgHr: 144, avgWatts: 137, normalizedWatts: 164, pace: null,
          },
          daysSince: { sameSport: 1, longerOfThisSport: 1, higherLoadAnySport: 7 },
        },
      ],
      weekSoFar: [
        { weekOf: "2026-12-21", sport: "bike", sessions: 2, hours: 4.1, km: 114.1, load: 318, sessionsWithLoad: 2 },
      ],
    },
  },
});
