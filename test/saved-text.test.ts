import assert from "node:assert/strict";
import { test } from "node:test";
import { savedTextContext, toSavedText } from "../agent/lib/saved-text.ts";

const saved = toSavedText("Light week: 4.4 hours.", new Date("2027-01-03T08:00:00Z"));
const context = (content: string | undefined, now?: string) =>
  savedTextContext(content, "weekly training review", 7, now ? new Date(now) : undefined);

test("shows his chat the latest text until it is too old", () => {
  assert.match(context(saved, "2027-01-03T09:00:00Z") ?? "", /weekly training review.*\n\nLight week: 4\.4 hours/);
  assert.equal(context(saved, "2027-01-10T08:00:00Z"), null);
});

test("ignores a missing or unreadable text", () => {
  assert.equal(context(undefined), null);
  assert.equal(context("not json"), null);
  assert.equal(context("{}"), null);
});
