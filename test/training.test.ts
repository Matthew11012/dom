import assert from "node:assert/strict";
import { test } from "node:test";
import { homeDate } from "../agent/lib/time.ts";
import {
  canonicalActivities,
  mondayOf,
  recoveryDays,
  sportOf,
  weeklyTotals,
  type GarminActivity,
} from "../agent/lib/training.ts";

let nextId = 1;
/** `start` is Brisbane time. */
function garmin(typeKey: string, start: string, minutes: number, more: Partial<GarminActivity> = {}) {
  return {
    activityId: nextId++,
    activityType: { typeKey },
    startTimeLocal: start,
    beginTimestamp: Date.parse(`${start.replace(" ", "T")}+10:00`),
    duration: minutes * 60,
    ...more,
  } satisfies GarminActivity;
}

test("groups Garmin's activity types by sport", () => {
  for (const key of ["road_biking", "indoor_cycling", "virtual_ride", "cycling"]) assert.equal(sportOf(key), "bike");
  for (const key of ["lap_swimming", "open_water_swimming"]) assert.equal(sportOf(key), "swim");
  for (const key of ["treadmill_running", "trail_running"]) assert.equal(sportOf(key), "run");
  for (const key of ["swimToBikeTransition_v2", "motorcycling", undefined]) assert.equal(sportOf(key), "other");
});

test("counts a brick as its legs, not the parent as well", () => {
  const { activities } = canonicalActivities([
    garmin("multi_sport", "2026-12-26 06:00:00", 92, { isParent: true }),
    garmin("running", "2026-12-26 07:02:00", 30),
    garmin("cycling", "2026-12-26 06:00:00", 60),
  ]);
  assert.deepEqual(activities.map((a) => [a.sport, a.minutes]), [["bike", 60], ["run", 30]]);
});

test("counts a ride recorded on two devices once, keeping the one with power", () => {
  const watch = garmin("cycling", "2026-12-26 06:00:00", 185);
  const edge = garmin("road_biking", "2026-12-26 06:03:00", 180, { avgPower: 150 });
  for (const order of [[watch, edge], [edge, watch]]) {
    const { activities, duplicatesHidden } = canonicalActivities(order);
    assert.deepEqual(activities.map((a) => a.avgWatts), [150]);
    assert.equal(duplicatesHidden, 1);
  }
});

test("keeps separate rides on the same day, and different sports at the same time", () => {
  const { activities } = canonicalActivities([
    garmin("cycling", "2026-12-26 06:00:00", 60),
    garmin("cycling", "2026-12-26 07:05:00", 60),
    garmin("running", "2026-12-26 07:05:00", 60),
  ]);
  assert.equal(activities.length, 3);
});

test("totals each Monday-to-Sunday week and shows when TSS is partial", () => {
  const { activities } = canonicalActivities([
    garmin("cycling", "2026-12-20 06:00:00", 60, { distance: 30_000, trainingStressScore: 50.4 }),
    garmin("cycling", "2026-12-21 06:00:00", 90, { distance: 45_500, trainingStressScore: 80 }),
    garmin("cycling", "2026-12-27 06:00:00", 30),
  ]);
  assert.deepEqual(weeklyTotals(activities), [
    { weekOf: "2026-12-14", sport: "bike", sessions: 1, hours: 1, km: 30, tss: 50, sessionsWithTss: 1 },
    { weekOf: "2026-12-21", sport: "bike", sessions: 2, hours: 2, km: 45.5, tss: 80, sessionsWithTss: 1 },
  ]);
  assert.equal(mondayOf("2027-01-01"), "2026-12-28");
});

test("joins recovery feeds by date and leaves gaps as null", () => {
  const rows = recoveryDays(
    { data: [{ calendarDate: "2026-12-27", heartRate: { restingValue: 48 } }] },
    [{ calendarDate: "2026-12-26", sleepTimeSeconds: 27_000 }],
    null,
  );
  assert.deepEqual(rows.map((r) => [r.date, r.restingHr, r.sleepHours, r.hrvLastNight]), [
    ["2026-12-26", null, 7.5, null],
    ["2026-12-27", 48, null, null],
  ]);
  assert.deepEqual(recoveryDays(null, null, null), []);
});

test("uses the Brisbane date, not the UTC one", () => {
  const earlyMorning = new Date("2026-12-26T20:00:00Z");
  assert.equal(homeDate(0, earlyMorning), "2026-12-27");
  assert.equal(homeDate(7, earlyMorning), "2026-12-20");
});
