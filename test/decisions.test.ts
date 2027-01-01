import assert from "node:assert/strict";
import { test } from "node:test";
import { localDb } from "../agent/lib/db.ts";
import { deleteDecision, deletePrompt, findDecisions, saveDecision, savePrompt } from "../agent/lib/decisions.ts";

let calls = 0;
const origin = () => ({ sessionId: "s1", turnId: "t1", callId: `call-${++calls}` });

test("the latest answer is current and the older ones are its history", async () => {
  const db = await localDb();
  await saveDecision(db, { topic: "Race  wetsuit", decision: "Buy the blue one", reason: "cheapest" }, origin());
  const second = await saveDecision(db, { topic: "race wetsuit", decision: "Rent one" }, origin());
  assert.equal(second.saved && second.replaced?.decision, "Buy the blue one");
  // Found by a word that only the old answer has.
  const { decisions } = await findDecisions(db, "the blue wetsuits?");
  assert.equal(decisions.length, 1);
  assert.equal(decisions[0]!.decision, "Rent one");
  assert.deepEqual(decisions[0]!.earlier.map(({ decision, reason }) => [decision, reason]), [["Buy the blue one", "cheapest"]]);
  assert.match(decisions[0]!.decidedOn, /^\d{4}-\d\d-\d\d$/);
  assert.equal((await findDecisions(db, "blue")).decisions[0]!.decision, "Rent one");
});

test("a topic that looks like a saved one is held back until Dom picks", async () => {
  const db = await localDb();
  await saveDecision(db, { topic: "race wetsuit", decision: "Rent one" }, origin());
  const held = await saveDecision(db, { topic: "wetsuits", decision: "Buy one" }, origin());
  assert.equal(held.saved, false);
  assert.deepEqual(!held.saved && held.similar.map(({ topic }) => topic), ["race wetsuit"]);
  assert.equal((await findDecisions(db)).decisions.length, 1);
  // Ruling out a topic it wasn't shown doesn't count.
  const wrong = await saveDecision(db, { topic: "race hotel", decision: "Near the start", differentFrom: ["race"] }, origin());
  assert.equal(wrong.saved, false);
  const separate = await saveDecision(db, { topic: "race hotel", decision: "Near the start", differentFrom: ["Race wetsuit"] }, origin());
  assert.equal(separate.saved, true);
  assert.equal((await findDecisions(db)).decisions.length, 2);
});

test("a repeated step saves once", async () => {
  const db = await localDb();
  const same = origin();
  await saveDecision(db, { topic: "coffee", decision: "Flat white" }, same);
  const again = await saveDecision(db, { topic: "coffee", decision: "Flat white" }, same);
  assert.equal(again.saved && again.replaced, null);
  assert.deepEqual((await findDecisions(db, "coffee")).decisions[0]!.earlier, []);
});

test("no match returns every topic, and odd searches are harmless", async () => {
  const db = await localDb();
  await saveDecision(db, { topic: "race hotel", decision: "Near the start" }, origin());
  for (const about of ["accommodation", "the", "' | & :* <->", "!!"]) {
    assert.deepEqual(await findDecisions(db, about), { decisions: [], more: false, allTopics: ["race hotel"] });
  }
  assert.equal((await findDecisions(db, "race-hotel")).decisions.length, 1);
});

test("deleting erases one topic and its history only", async () => {
  const db = await localDb();
  await saveDecision(db, { topic: "coffee", decision: "Flat white" }, origin());
  await saveDecision(db, { topic: "coffee", decision: "Long black" }, origin());
  await saveDecision(db, { topic: "race hotel", decision: "Near the start" }, origin());
  assert.deepEqual(await deleteDecision(db, "Coffee "), { deleted: 2 });
  assert.deepEqual(await deleteDecision(db, "coffee"), { deleted: 0 });
  assert.deepEqual((await findDecisions(db)).decisions.map(({ topic }) => topic), ["race hotel"]);
});

test("approval prompts say exactly what is saved or erased", () => {
  assert.equal(
    savePrompt({ topic: "Race wetsuit", decision: "Rent one", reason: "cheaper" }),
    'Save your decision on race wetsuit: "Rent one", because "cheaper"?',
  );
  assert.equal(deletePrompt("Coffee"), "Delete your decision on coffee and its history for good?");
});
