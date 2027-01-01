import assert from "node:assert/strict";
import { test } from "node:test";
import { addDebriefed, debriefPrompt, parseDebriefed } from "../agent/lib/debrief.ts";

test("keeps the sessions already covered for three days", () => {
  const now = Date.parse("2027-01-05T00:00:00Z");
  const day = 86_400_000;
  assert.deepEqual(addDebriefed([[now - 5 * day, now - 4 * day]], [[now - 2, now - 1]], now), [[now - 2, now - 1]]);
});

test("reads missing or broken storage as nothing covered", () => {
  assert.deepEqual(parseDebriefed(undefined), []);
  assert.deepEqual(parseDebriefed("not json"), []);
  assert.deepEqual(parseDebriefed("{}"), []);
  assert.deepEqual(parseDebriefed("[[1,2]]"), [[1, 2]]);
});

test("names each new session in the request", () => {
  assert.match(debriefPrompt(["11", "12"]), /activity 11, 12\./);
});
