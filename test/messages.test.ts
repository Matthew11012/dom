import assert from "node:assert/strict";
import { test } from "node:test";
import { localDb } from "../agent/lib/db.ts";
import { deleteMessages, deleteMessagesPrompt, type Message, readAround, saveMessage, searchMessages } from "../agent/lib/messages.ts";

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

const asking = { sessionId: "now", turnId: "now" };

async function chat(lines: [author: Message["author"], text: string, sentAt: string, extra?: Partial<Message>][]) {
  const db = await localDb();
  for (const [index, [author, text, sentAt, extra]] of lines.entries()) {
    await saveMessage(db, { ...message, position: { line: index, index: 0 }, author, text, sentAt: new Date(sentAt), ...extra });
  }
  return db;
}

test("finds messages with every word first, then the newest, and never the question itself", async () => {
  const db = await chat([
    ["matthew", "What size wetsuit should I get?", "2027-01-02T01:00:00Z"],
    ["dom", "A medium wetsuit.", "2027-01-02T01:01:00Z"],
    ["matthew", "I might rent wetsuits instead", "2027-01-05T01:00:00Z"],
    ["matthew", "What did we say about wetsuit size?", "2027-01-06T01:00:00Z", asking],
  ]);
  const texts = async (search: Parameters<typeof searchMessages>[1]) =>
    (await searchMessages(db, search, asking)).messages.map(({ id }) => id);
  assert.deepEqual(await texts({ words: "wetsuit-size" }), [1, 3, 2]);
  assert.deepEqual(await texts({ words: "the" }), []);
  assert.deepEqual(await texts({ words: "' | & :*" }), []);
});

test("filters by Brisbane day", async () => {
  const db = await chat([
    ["matthew", "late on the 1st", "2027-01-01T13:59:00Z"],
    ["matthew", "early on the 2nd", "2027-01-01T14:00:00Z"],
    ["matthew", "early on the 3rd", "2027-01-02T14:00:00Z"],
  ]);
  const { messages } = await searchMessages(db, { from: "2027-01-02", to: "2027-01-02" }, asking);
  assert.deepEqual(messages.map(({ text, sentAt }) => [text, sentAt]), [["early on the 2nd", "2027-01-02 00:00"]]);
});

test("says when there are more, and cuts long messages", async () => {
  const db = await chat(
    Array.from({ length: 16 }, (_, i) => ["dom", `swim ${"x".repeat(700)}`, `2027-01-02T01:${10 + i}:00Z`] as const).map(
      (line) => [...line],
    ),
  );
  const { messages, more } = await searchMessages(db, { words: "swim" }, asking);
  assert.equal(messages.length, 15);
  assert.equal(more, true);
  assert.equal(messages[0]!.text.length, 601);
});

test("reads the conversation around a match, in order and across chats", async () => {
  const db = await chat([
    ["matthew", "one", "2027-01-02T01:00:00Z"],
    ["dom", "two", "2027-01-02T01:01:00Z"],
    ["dom", "brief", "2027-01-02T20:00:00Z", { sessionId: "s2", schedule: "brief" }],
    ["matthew", "four", "2027-01-02T21:00:00Z"],
    ["dom", "five", "2027-01-02T21:01:00Z"],
  ]);
  assert.deepEqual((await readAround(db, { id: 3, before: 1, after: 1 })).map(({ text }) => text), ["two", "brief", "four"]);
  assert.deepEqual(await readAround(db, { id: 99, before: 1, after: 1 }), []);
});

test("deletes only messages whose id and text match", async () => {
  const long = `first line\nsecond ${"y".repeat(100)}`;
  const db = await chat([
    ["matthew", long, "2027-01-02T01:00:00Z"],
    ["matthew", "keep me", "2027-01-02T01:01:00Z"],
  ]);
  assert.deepEqual(
    await deleteMessages(db, [{ id: 1, text: `${long.slice(0, 80)}…` }, { id: 2, text: "keep" }]),
    { deleted: [1], notFound: [2] },
  );
  assert.equal((await db.query("select id from messages")).length, 1);
  assert.equal(deleteMessagesPrompt([{ id: 1, text: "keep me" }]), 'Delete this saved message for good? "keep me"');
  assert.match(deleteMessagesPrompt([{ id: 1, text: long }, { id: 2, text: "b" }]), /^Delete these 2 saved messages for good\? "first line second y+…"; "b"$/);
});
