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
