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
          { weekOf: "2026-12-14", sport: "bike", sessions: 1, hours: 3.6, km: 92.4, tss: 203, sessionsWithTss: 1 },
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
];
