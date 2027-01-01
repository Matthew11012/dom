import assert from "node:assert/strict";
import { test } from "node:test";
import { localDb } from "../agent/lib/db.ts";
import { type Message, saveMessage } from "../agent/lib/messages.ts";

const message: Message = {
  sessionId: "s1",
  turnId: "t1",
  position: { line: 3, index: 0 },
  author: "matthew",
  schedule: null,
  afterEmail: false,
  text: " Which wetsuit? ",
  sentAt: new Date("2027-01-01T02:00:00Z"),
};

test("saves each message once and skips blank ones", async () => {
  const db = await localDb();
  await saveMessage(db, message);
  await saveMessage(db, message);
  await saveMessage(db, { ...message, position: { line: 4, index: 0 }, text: "  " });
  await saveMessage(db, { ...message, position: { line: 5, index: 0 }, author: "dom", schedule: "brief", afterEmail: true, text: "The blue one." });
  const rows = await db.query(
    `select author, schedule, after_email, text, sent_at = '2027-01-01T02:00:00Z' as on_time from messages order by line`,
  );
  assert.deepEqual(rows, [
    { author: "matthew", schedule: null, after_email: false, text: "Which wetsuit?", on_time: true },
    { author: "dom", schedule: "brief", after_email: true, text: "The blue one.", on_time: true },
  ]);
});
