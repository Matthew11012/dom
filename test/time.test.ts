import assert from "node:assert/strict";
import { test } from "node:test";
import { assertReminderTiming, homeTime } from "../agent/lib/time.ts";

const now = new Date("2026-12-23T20:30:00Z"); // 06:30 on Thursday 24 December in Brisbane
const timezone = "Australia/Brisbane";

test("the model is told the Brisbane date, not the UTC one", () => {
  assert.match(homeTime(now), /Thursday.*24 December 2026.*06:30/);
});

test("reminders need a timezone and a future time", () => {
  const at = (at: string, tz?: string) => () => assertReminderTiming({ type: "single", at, timezone: tz }, now);
  assert.doesNotThrow(at("2026-12-24T06:31", timezone));
  assert.doesNotThrow(at("2030-01-01T09:00", timezone));
  assert.throws(at("2026-12-24T06:30", timezone), /already passed/);
  assert.throws(at("2026-12-23T16:00", timezone), /already passed/);
  assert.throws(at("2026-12-24T16:00"), /timezone/);
  assert.throws(() => assertReminderTiming({ type: "cron", cron: "0 7 * * 1" }, now), /timezone/);
  assert.doesNotThrow(() => assertReminderTiming({ type: "delay", minutes: 1 }, now));
});
