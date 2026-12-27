import assert from "node:assert/strict";
import { test } from "node:test";
import { hasLastNight, pastDeadline } from "../agent/lib/brief.ts";
import { homeHour } from "../agent/lib/time.ts";

const today = "2026-12-28";

test("waits until Garmin has last night's finished sleep", () => {
  const night = { calendarDate: today, sleepTimeSeconds: 27_000, sleepWindowConfirmed: true };
  assert.equal(hasLastNight([night], today), true);
  assert.equal(hasLastNight(null, today), false);
  assert.equal(hasLastNight([{ ...night, calendarDate: "2026-12-27" }], today), false);
  assert.equal(hasLastNight([{ ...night, sleepTimeSeconds: null }], today), false);
  assert.equal(hasLastNight([{ ...night, sleepWindowConfirmed: false }], today), false);
});

test("stops waiting at 9am Brisbane time", () => {
  assert.equal(homeHour(new Date("2026-12-27T22:59:00Z")), 8);
  assert.equal(homeHour(new Date("2026-12-27T23:00:00Z")), 9);
  assert.equal(homeHour(new Date("2026-12-27T14:00:00Z")), 0);
  assert.equal(pastDeadline(8), false);
  assert.equal(pastDeadline(9), true);
});
