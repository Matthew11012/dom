import assert from "node:assert/strict";
import { test } from "node:test";
import { localDb, SCHEMA } from "../agent/lib/db.ts";
import { addItems, addPrompt, changeItems, changePrompt, listItems } from "../agent/lib/lists.ts";

test("adds items once, whatever the spelling of the list or item", async () => {
  const db = await localDb();
  const first = await addItems(db, [
    { text: "Milk", list: "Shopping " },
    { text: "renew rego", list: "tasks", dueOn: "2027-01-20" },
  ]);
  assert.deepEqual(first.added.map(({ list, text, dueOn }) => [list, text, dueOn]), [
    ["shopping", "Milk", null],
    ["tasks", "renew rego", "2027-01-20"],
  ]);
  const again = await addItems(db, [{ text: "milk", list: "shopping" }]);
  assert.deepEqual(again, { added: [], alreadyOpen: [first.added[0]] });
});

test("shows open items soonest due first, and filters them", async () => {
  const db = await localDb();
  await addItems(db, [
    { text: "no date", list: "tasks" },
    { text: "later", list: "tasks", dueOn: "2027-02-01" },
    { text: "sooner", list: "race", dueOn: "2027-01-05" },
  ]);
  const texts = async (options?: Parameters<typeof listItems>[1]) =>
    (await listItems(db, options)).items.map(({ text }) => text);
  assert.deepEqual(await texts(), ["sooner", "later", "no date"]);
  assert.deepEqual(await texts({ list: " Tasks" }), ["later", "no date"]);
  assert.deepEqual(await texts({ dueBy: "2027-01-05" }), ["sooner"]);
});

test("says when there are more items than it shows", async () => {
  const db = await localDb();
  await addItems(db, Array.from({ length: 101 }, (_, i) => ({ text: `item ${i}`, list: "tasks" })));
  const { items, more } = await listItems(db);
  assert.equal(items.length, 100);
  assert.equal(more, true);
});

test("ticks off, re-dates and brings back an item without erasing it", async () => {
  const db = await localDb();
  const { added } = await addItems(db, [{ text: "renew rego", list: "tasks", dueOn: "2027-01-20" }]);
  const { id } = added[0]!;
  const done = await changeItems(db, [{ id, item: "renew rego", status: "done" }]);
  assert.equal(done.changed[0]!.dueOn, "2027-01-20");
  assert.deepEqual((await listItems(db)).items, []);
  assert.equal((await listItems(db, { status: "done" })).items.length, 1);
  const back = await changeItems(db, [{ id, item: "Renew rego", status: "open", dueOn: null, newText: "pay rego" }]);
  assert.deepEqual(back.changed, [{ id, list: "tasks", text: "pay rego", status: "open", dueOn: null }]);
});

test("a wrong number or a clash changes nothing, and the rest still goes through", async () => {
  const db = await localDb();
  const { added } = await addItems(db, [
    { text: "milk", list: "shopping" },
    { text: "eggs", list: "shopping" },
  ]);
  const [milk, eggs] = added;
  const result = await changeItems(db, [
    { id: milk!.id, item: "eggs", status: "done" },
    { id: milk!.id, item: "milk", newText: "eggs" },
    { id: eggs!.id, item: "eggs", status: "done" },
  ]);
  assert.deepEqual(result.failed.map(({ id }) => id), [milk!.id, milk!.id]);
  assert.deepEqual(result.changed.map(({ text }) => text), ["eggs"]);
  assert.deepEqual((await listItems(db)).items, [milk]);
});

test("creating the tables again keeps what is saved", async () => {
  const db = await localDb();
  await addItems(db, [{ text: "milk", list: "shopping" }]);
  for (const statement of SCHEMA) await db.query(statement);
  assert.equal((await listItems(db)).items.length, 1);
});

test("approval prompts quote exactly what changes", () => {
  assert.equal(
    addPrompt([{ text: "milk", list: "Shopping" }, { text: "renew rego", list: "tasks", dueOn: "2027-01-20" }]),
    'Add "milk" to shopping; "renew rego" to tasks, due 2027-01-20?',
  );
  assert.equal(
    changePrompt([{ id: 1, item: "milk", status: "done" }, { id: 2, item: "rego", newText: "pay rego", dueOn: null }]),
    'Change "milk": mark as done; "rego": reword to "pay rego", clear the due date?',
  );
});
