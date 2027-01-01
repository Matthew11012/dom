import type { Db } from "./db.js";

export interface Message {
  sessionId: string;
  turnId: string;
  /** Where the event sits in the session, which never changes. */
  position: { line: number; index: number };
  author: "matthew" | "dom";
  /** The schedule Dom was running, such as the morning brief. Null in an ordinary chat. */
  schedule: string | null;
  /** The chat had read email by then, so the text may repeat what someone else wrote. */
  afterEmail: boolean;
  text: string;
  sentAt: Date;
}

/** Saves one message. Blank ones are skipped, and a repeat adds nothing. */
export async function saveMessage(db: Db, message: Message): Promise<void> {
  const text = message.text.trim();
  if (!text) return;
  await db.query(
    `insert into messages (session_id, turn_id, line, part, author, schedule, after_email, text, sent_at)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9::timestamptz)
     on conflict (session_id, line, part) do nothing`,
    [
      message.sessionId,
      message.turnId,
      message.position.line,
      message.position.index,
      message.author,
      message.schedule,
      message.afterEmail,
      text,
      message.sentAt.toISOString(),
    ],
  );
}

export interface FoundMessage {
  id: number;
  author: Message["author"];
  /** Brisbane time, YYYY-MM-DD HH:MM. */
  sentAt: string;
  schedule: string | null;
  afterEmail: boolean;
  /** Cut off with "…" if it is long. */
  text: string;
}

export interface Search {
  words?: string;
  /** Brisbane dates, YYYY-MM-DD, both included. */
  from?: string;
  to?: string;
}

const MAX_FOUND = 15;
const MAX_TEXT = 600;
/** Enough of a message to tell it apart when deleting. */
const QUOTE = 60;
const COLUMNS = `id, author, schedule, after_email as "afterEmail",
  to_char(sent_at at time zone 'Australia/Brisbane', 'YYYY-MM-DD HH24:MI') as "sentAt",
  case when length(text) > ${MAX_TEXT} then left(text, ${MAX_TEXT}) || '…' else text end as text`;
/** Any form of a word matches, and common words such as "the" don't count. Punctuation can't add query syntax. */
const EVERY_WORD = `plainto_tsquery('english', regexp_replace($1, '[^[:alnum:]]+', ' ', 'g'))`;
const ANY_WORD = `replace(${EVERY_WORD}::text, '&', '|')::tsquery`;
const DAY = (param: string) => `(${param}::date::timestamp at time zone 'Australia/Brisbane')`;

/**
 * Messages with any of the words: those with every word first, then the newest. The turn that asked is
 * left out, because the question would always match itself.
 */
export async function searchMessages(
  db: Db,
  { words, from, to }: Search,
  asking: { sessionId: string; turnId: string },
): Promise<{ messages: FoundMessage[]; more: boolean }> {
  const messages = await db.query<FoundMessage>(
    `select ${COLUMNS} from messages
     where ($1::text is null or to_tsvector('english', text) @@ ${ANY_WORD})
       and ($2::date is null or sent_at >= ${DAY("$2")})
       and ($3::date is null or sent_at < ${DAY("$3")} + interval '1 day')
       and not (session_id = $4 and turn_id = $5)
     order by coalesce(to_tsvector('english', text) @@ ${EVERY_WORD}, false) desc, sent_at desc, id desc
     limit ${MAX_FOUND + 1}`,
    [words?.trim() || null, from ?? null, to ?? null, asking.sessionId, asking.turnId],
  );
  return { messages: messages.slice(0, MAX_FOUND), more: messages.length > MAX_FOUND };
}

/** The conversation around one message, oldest first, across chats in the order he saw it. */
export async function readAround(
  db: Db,
  { id, before, after }: { id: number; before: number; after: number },
): Promise<FoundMessage[]> {
  return db.query<FoundMessage>(
    `with found as (select sent_at, id from messages where id = $1),
     near as (
       (select m.* from messages m, found f where (m.sent_at, m.id) <= (f.sent_at, f.id)
        order by m.sent_at desc, m.id desc limit $2::int + 1)
       union all
       (select m.* from messages m, found f where (m.sent_at, m.id) > (f.sent_at, f.id)
        order by m.sent_at, m.id limit $3::int)
     )
     select ${COLUMNS} from near order by near.sent_at, near.id`,
    [id, before, after],
  );
}

export interface Deletion {
  id: number;
  /** How the message starts. A wrong id then deletes nothing, and the approval quotes the real one. */
  text: string;
}

const start = (text: string) => text.trim().replace(/\s+/g, " ").slice(0, QUOTE);

/** Erases messages for good. Returns the ids that matched their text and are gone. */
export async function deleteMessages(db: Db, messages: Deletion[]): Promise<{ deleted: number[]; notFound: number[] }> {
  const deleted: number[] = [];
  for (const { id, text } of messages) {
    const rows = await db.query<{ id: number }>(
      `delete from messages
       where id = $1 and left(regexp_replace(trim(text), '\\s+', ' ', 'g'), ${QUOTE}) = $2 returning id`,
      [id, start(text)],
    );
    deleted.push(...rows.map((row) => row.id));
  }
  return { deleted, notFound: messages.map(({ id }) => id).filter((id) => !deleted.includes(id)) };
}

/** What Matthew sees before messages are erased. */
export function deleteMessagesPrompt(messages: Deletion[]): string {
  const quotes = messages.map(({ text }) => {
    const shown = start(text);
    return `"${shown}${text.trim().length > shown.length ? "…" : ""}"`;
  });
  return `Delete ${messages.length === 1 ? "this saved message" : `these ${messages.length} saved messages`} for good? ${quotes.join("; ")}`;
}
