import assert from "node:assert/strict";
import { test } from "node:test";
import { homeDate } from "../agent/lib/time.ts";
import {
  canonicalActivities,
  compareSession,
  mondayOf,
  newSessions,
  recoveryDays,
  sessionsToDebrief,
  spanOf,
  sportOf,
  weekReview,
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

test("takes the load from the other recording when the kept one has none", () => {
  const watch = garmin("virtual_ride", "2026-12-26 06:00:00", 61, { activityTrainingLoad: 88.4 });
  const imported = garmin("virtual_ride", "2026-12-26 06:01:00", 60, { avgPower: 150 });
  const { activities } = canonicalActivities([watch, imported]);
  assert.deepEqual(activities.map((a) => [a.avgWatts, a.load]), [[150, 88]]);
  assert.equal("activityTrainingLoad" in imported, false);
});

test("totals each Monday-to-Sunday week and shows when load is partial", () => {
  const { activities } = canonicalActivities([
    garmin("cycling", "2026-12-20 06:00:00", 60, { distance: 30_000, activityTrainingLoad: 50.4 }),
    garmin("cycling", "2026-12-21 06:00:00", 90, { distance: 45_500, activityTrainingLoad: 80 }),
    garmin("cycling", "2026-12-27 06:00:00", 30),
  ]);
  assert.deepEqual(weeklyTotals(activities), [
    { weekOf: "2026-12-14", sport: "bike", sessions: 1, hours: 1, km: 30, load: 50, sessionsWithLoad: 1 },
    { weekOf: "2026-12-21", sport: "bike", sessions: 2, hours: 2, km: 45.5, load: 80, sessionsWithLoad: 1 },
  ]);
  assert.equal(mondayOf("2027-01-01"), "2026-12-28");
});

test("reviews a week against the three before it", () => {
  const { activities } = canonicalActivities([
    garmin("running", "2026-12-01 17:00:00", 60, { activityTrainingLoad: 100 }),
    garmin("cycling", "2026-12-12 06:00:00", 120, { activityTrainingLoad: 200 }),
    // Nothing from 14 to 20 December, which counts as a zero week.
    garmin("cycling", "2026-12-27 06:00:00", 90, { activityTrainingLoad: 150 }),
    garmin("running", "2026-12-28 06:00:00", 30, { activityTrainingLoad: 40 }),
  ]);
  const recovery = recoveryDays(
    { data: [{ calendarDate: "2026-12-20", heartRate: { restingValue: 50 } }] },
    [
      { calendarDate: "2026-12-26", sleepTimeSeconds: 25_200 },
      { calendarDate: "2026-12-27", sleepTimeSeconds: 28_800 },
    ],
    null,
  );
  const review = weekReview(activities, recovery, "2026-12-21", "2026-12-28");
  assert.equal(review.inProgress, false);
  assert.equal(review.weeksToRace, 24);
  assert.deepEqual(review.total, { sessions: 1, hours: 1.5, load: 150, sessionsWithLoad: 1 });
  assert.deepEqual(review.previousWeeks.map((w) => [w.weekOf, w.load]), [
    ["2026-11-30", 100],
    ["2026-12-07", 200],
    ["2026-12-14", 0],
  ]);
  assert.deepEqual(review.previousAverage, { hours: 1, load: 100 });
  // The run on the 28th is after the reviewed week.
  assert.deepEqual(review.lastSession, [
    { sport: "swim", daysAgo: null },
    { sport: "bike", daysAgo: 0 },
    { sport: "run", daysAgo: 26 },
  ]);
  assert.equal(review.recovery.thisWeek.sleepHours, 7.5);
  assert.equal(review.recovery.thisWeek.restingHr, null);
  assert.equal(review.recovery.previousWeeks.restingHr, 50);
  assert.equal(weekReview(activities, recovery, "2026-12-28", "2026-12-28").inProgress, true);
});

test("highlights the highest load, or the longest session without one", () => {
  const highlight = (loads: (number | undefined)[]) => {
    const { activities } = canonicalActivities([
      garmin("cycling", "2026-12-25 06:00:00", 150, { activityName: "Long", activityTrainingLoad: loads[0] }),
      garmin("cycling", "2026-12-26 06:00:00", 90, { activityName: "Hard", activityTrainingLoad: loads[1] }),
    ]);
    return weekReview(activities, [], "2026-12-21", "2026-12-27").highlight?.name;
  };
  assert.equal(highlight([124, 194]), "Hard");
  assert.equal(highlight([undefined, undefined]), "Long");
  assert.equal(weekReview([], [], "2026-12-21", "2026-12-27").highlight, null);
});

test("gives no average load when an earlier session has none", () => {
  const { activities } = canonicalActivities([
    garmin("cycling", "2026-12-15 06:00:00", 60, { activityTrainingLoad: 80 }),
    garmin("virtual_ride", "2026-12-16 06:00:00", 60),
    garmin("virtual_ride", "2026-12-23 06:00:00", 60),
  ]);
  const review = weekReview(activities, [], "2026-12-21", "2026-12-27");
  assert.equal(review.total.load, null);
  assert.equal(review.previousAverage.load, null);
  assert.equal(review.previousAverage.hours, 0.7);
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

const at = (time: string) => Date.parse(`2027-01-02T${time}:00+10:00`);

test("finds a finished session once, even when the Edge's copy arrives later", () => {
  const watch = garmin("cycling", "2027-01-02 06:00:00", 90);
  const edge = garmin("road_biking", "2027-01-02 06:02:00", 88, { avgPower: 150 });
  const since = at("00:00");
  assert.deepEqual(newSessions([watch], since, [], at("08:00")), [watch]);
  assert.deepEqual(newSessions([watch, edge], since, [spanOf(watch)], at("08:15")), []);
});

test("still finds the next session after one has had its debrief", () => {
  const ride = garmin("cycling", "2027-01-02 06:00:00", 60);
  const run = garmin("running", "2027-01-02 07:00:00", 30);
  const found = newSessions([ride, run], at("00:00"), [spanOf(ride)], at("08:00"));
  assert.deepEqual(found, [run]);
});

test("skips sessions from before it was on, old ones, walks and very short ones", () => {
  const ride = garmin("cycling", "2027-01-02 06:00:00", 60);
  assert.equal(newSessions([ride], at("09:00"), [], at("09:15")).length, 0);
  assert.equal(newSessions([ride], 0, [], at("07:00") + 19 * 3_600_000).length, 0);
  const small = [garmin("walking", "2027-01-02 06:00:00", 60), garmin("running", "2027-01-02 08:00:00", 5)];
  assert.equal(newSessions(small, 0, [], at("09:00")).length, 0);
});

test("debriefs the latest session with the rest of its brick, or the ids it is given", () => {
  const early = garmin("lap_swimming", "2027-01-02 05:00:00", 30);
  const bike = garmin("cycling", "2027-01-02 07:00:00", 60);
  const run = garmin("running", "2027-01-02 08:05:00", 30);
  const ids = (found: GarminActivity[]) => found.map((a) => a.activityId);
  assert.deepEqual(ids(sessionsToDebrief([early, bike, run])), ids([bike, run]));
  assert.deepEqual(ids(sessionsToDebrief([early, bike, run], [String(early.activityId)])), ids([early]));
  assert.deepEqual(sessionsToDebrief([]), []);

  const edge = garmin("road_biking", "2027-01-02 07:01:00", 59, { avgPower: 150 });
  assert.deepEqual(ids(sessionsToDebrief([bike, edge], [String(bike.activityId)])), ids([edge]));
});

test("compares a session with earlier ones that lasted about as long", () => {
  const { activities } = canonicalActivities([
    garmin("running", "2026-12-20 06:00:00", 120, { distance: 20_000, averageHR: 140, activityTrainingLoad: 250 }),
    garmin("running", "2026-12-26 06:00:00", 50, { distance: 8_000, averageHR: 150, activityTrainingLoad: 100 }),
    garmin("running", "2026-12-30 06:00:00", 40, { distance: 7_000, averageHR: 156, activityTrainingLoad: 90 }),
    garmin("running", "2027-01-02 06:00:00", 45, { distance: 9_000, averageHR: 148, activityTrainingLoad: 110 }),
    garmin("running", "2027-01-03 06:00:00", 45, { distance: 5_000, averageHR: 180 }),
  ]);
  const result = compareSession(activities[3]!, activities);
  assert.equal(result.session.pace, "5:00 per km");
  assert.equal(result.similarSessions.sessions, 2);
  assert.equal(result.similarSessions.avgHr, 153);
  assert.equal(result.similarSessions.pace, "6:00 per km");
  assert.equal(result.allOfThisSport.sessions, 3);
  assert.deepEqual(result.daysSince, { sameSport: 3, longerOfThisSport: 7, higherLoadAnySport: 13 });
});

test("gives swim pace per 100 m, and nulls when there is nothing to compare", () => {
  const { activities } = canonicalActivities([garmin("lap_swimming", "2027-01-02 06:00:00", 30, { distance: 1_000 })]);
  const result = compareSession(activities[0]!, activities);
  assert.equal(result.session.pace, "3:00 per 100 m");
  assert.equal(result.similarSessions.sessions, 0);
  assert.equal(result.similarSessions.load, null);
  assert.deepEqual(result.daysSince, { sameSport: null, longerOfThisSport: null, higherLoadAnySport: null });
});
