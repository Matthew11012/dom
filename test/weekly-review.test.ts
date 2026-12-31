import assert from "node:assert/strict";
import { test } from "node:test";
import { reviewContext } from "../agent/lib/weekly-review.ts";

const saved = JSON.stringify({ sentAt: "2027-01-03T08:00:00.000Z", text: "Light week: 4.4 hours." });

test("shows his chat the latest review for a week", () => {
  assert.match(reviewContext(saved, new Date("2027-01-03T09:00:00Z")) ?? "", /Light week: 4\.4 hours/);
  assert.equal(reviewContext(saved, new Date("2027-01-10T08:00:00Z")), null);
});

test("ignores a missing or unreadable review", () => {
  assert.equal(reviewContext(undefined), null);
  assert.equal(reviewContext("not json"), null);
  assert.equal(reviewContext("{}"), null);
});
