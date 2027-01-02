import assert from "node:assert/strict";
import { test } from "node:test";
import { COPIES, restoreStatements, slotFor, TABLES, takeBackup } from "../agent/lib/backup.ts";
import { type Db, localDb } from "../agent/lib/db.ts";
import { findDecisions, saveDecision } from "../agent/lib/decisions.ts";
import { addItems, changeItems, listItems } from "../agent/lib/lists.ts";
import { saveMessage } from "../agent/lib/messages.ts";

const restore = async (db: Db, backup: Parameters<typeof restoreStatements>[0]) => {
  for (const { text, params } of restoreStatements(backup)) await db.query(text, params);
};

test("covers every table in the database", async () => {
  const db = await localDb();
  const rows = await db.query<{ name: string }>(
    "select table_name as name from information_schema.tables where table_schema = 'public'",
  );
  assert.deepEqual(rows.map(({ name }) => name).sort(), [...TABLES].sort());
});

test("a backup restores into an empty database exactly, and new rows get new ids", async () => {
  const db = await localDb();
  const { added } = await addItems(db, [
    { text: "milk", list: "shopping" },
    { text: "renew rego", list: "tasks", dueOn: "2027-01-20" },
  ]);
  await changeItems(db, [{ id: added[0]!.id, item: "milk", status: "done" }]);
  await saveDecision(db, { topic: "coffee", decision: "Flat \"white\" ☕\nno sugar" }, { sessionId: "s", turnId: "t", callId: "c" });
  await saveMessage(db, {
    sessionId: "s", turnId: "t", position: { line: 1, index: 0 }, author: "dom", schedule: null,
    afterEmail: true, text: "It's done", sentAt: new Date("2027-01-01T02:00:00.123Z"),
  });
  const backup = JSON.parse(JSON.stringify(await takeBackup(db)));

  const fresh = await localDb();
  await restore(fresh, backup);
  await restore(fresh, backup);
  assert.deepEqual((await takeBackup(fresh)).tables, backup.tables);
  assert.equal((await listItems(fresh)).items[0]!.dueOn, "2027-01-20");
  assert.equal((await findDecisions(fresh, "coffee")).decisions.length, 1);
  const { added: after } = await addItems(fresh, [{ text: "eggs", list: "shopping" }]);
  assert.equal(after[0]!.id, 3);
});

test("an empty database backs up and restores, and ids still start at 1", async () => {
  const db = await localDb();
  const backup = await takeBackup(db);
  assert.deepEqual(backup.tables, { items: [], decisions: [], messages: [] });
  await restore(db, backup);
  assert.equal((await addItems(db, [{ text: "eggs", list: "shopping" }])).added[0]!.id, 1);
});

test("each week overwrites the oldest copy", () => {
  const sunday = new Date("2027-01-02T17:00:00Z");
  const slots = Array.from({ length: COPIES + 1 }, (_, i) => slotFor(new Date(sunday.getTime() + i * 7 * 86_400_000)));
  assert.equal(new Set(slots).size, COPIES);
  assert.equal(slots[0], slots[COPIES]);
  assert.equal(slotFor(new Date(sunday.getTime() + 20 * 60_000)), slots[0]);
});
