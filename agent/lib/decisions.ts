import type { Db } from "./db.js";

export interface Decision {
  topic: string;
  decision: string;
  reason: string | null;
  /** YYYY-MM-DD in Brisbane. */
  decidedOn: string;
}

export interface NewDecision {
  topic: string;
  decision: string;
  reason?: string;
  /** Saved topics Dom has looked at and ruled out. Naming them proves it saw them. */
  differentFrom?: string[];
}

/** Where it was decided, so the conversation around it can be found later. */
export interface Origin {
  sessionId: string;
  turnId: string;
  callId: string;
}

export type SaveResult =
  | { saved: true; decision: Decision; replaced: Decision | null }
  | { saved: false; reason: string; similar: Decision[] };

const MAX_SHOWN = 20;
const MAX_EARLIER = 5;
const MAX_TOPICS = 200;
const COLUMNS = `topic, decision, reason, to_char(decided_at at time zone 'Australia/Brisbane', 'YYYY-MM-DD') as "decidedOn"`;
/** The newest row for each topic. */
const CURRENT = `select distinct on (topic) * from decisions order by topic, id desc`;
/** Matches any of the words, in any form: "wetsuits" finds "wetsuit". Empty if they are all common words. */
const ANY_WORD = `replace(plainto_tsquery('english', regexp_replace($1, '[^[:alnum:]]+', ' ', 'g'))::text, '&', '|')::tsquery`;

/** One spelling for each topic, so a new answer lands on the old one. */
export function topicName(topic: string): string {
  return topic.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Saves a decision as the topic's current one and keeps the older ones. If the topic is new but shares
 * a word with a saved one, nothing is saved: two names for one topic would leave two current answers.
 */
export async function saveDecision(db: Db, input: NewDecision, origin: Origin): Promise<SaveResult> {
  const topic = topicName(input.topic);
  const [previous] = await db.query<Decision>(
    `select ${COLUMNS} from decisions where topic = $1 order by id desc limit 1`,
    [topic],
  );
  if (!previous) {
    const similar = await db.query<Decision>(
      `select ${COLUMNS} from (${CURRENT}) latest
       where to_tsvector('english', topic) @@ ${ANY_WORD} and topic <> all($2::text[])
       order by id desc limit ${MAX_SHOWN}`,
      [topic, (input.differentFrom ?? []).map(topicName)],
    );
    if (similar.length > 0) {
      return {
        saved: false,
        reason:
          "Not saved yet: these topics look similar. If one is the same subject, save again with its exact topic. Otherwise save again and list them in differentFrom.",
        similar,
      };
    }
  }
  await db.query(
    `insert into decisions (topic, decision, reason, session_id, turn_id, call_id)
     values ($1, $2, $3, $4, $5, $6) on conflict (session_id, call_id) do nothing`,
    [topic, input.decision.trim(), input.reason?.trim() || null, origin.sessionId, origin.turnId, origin.callId],
  );
  const [decision, replaced] = await db.query<Decision>(
    `select ${COLUMNS} from decisions where topic = $1 order by id desc limit 2`,
    [topic],
  );
  return { saved: true, decision: decision!, replaced: replaced ?? null };
}

/**
 * Current decisions, each with its earlier answers. Words match old answers too, so asking about a
 * dropped option finds what replaced it. With no match, it returns every topic to pick from.
 */
export async function findDecisions(
  db: Db,
  about?: string,
): Promise<{ decisions: (Decision & { earlier: Decision[] })[]; more: boolean; allTopics?: string[] }> {
  const words = about?.trim() || null;
  const found = await db.query<Decision>(
    `select ${COLUMNS} from (${CURRENT}) latest
     where $1::text is null or topic in (
       select topic from decisions
       where to_tsvector('english', topic || ' ' || decision || ' ' || coalesce(reason, '')) @@ ${ANY_WORD}
     )
     order by ts_rank(to_tsvector('english', topic || ' ' || decision), ${ANY_WORD}) desc nulls last, id desc
     limit ${MAX_SHOWN + 1}`,
    [words],
  );
  if (found.length === 0) {
    const topics = await db.query<{ topic: string }>(
      `select topic from (${CURRENT}) latest order by id desc limit ${MAX_TOPICS}`,
    );
    return { decisions: [], more: false, allTopics: topics.map(({ topic }) => topic) };
  }
  const shown = found.slice(0, MAX_SHOWN);
  const history = await db.query<Decision>(
    `select ${COLUMNS} from (
       select *, row_number() over (partition by topic order by id desc) as place
       from decisions where topic = any($1::text[])
     ) ranked where place between 2 and ${MAX_EARLIER + 1} order by id desc`,
    [shown.map(({ topic }) => topic)],
  );
  return {
    decisions: shown.map((current) => ({
      ...current,
      earlier: history.filter(({ topic }) => topic === current.topic),
    })),
    more: found.length > MAX_SHOWN,
  };
}

/** Erases a topic's decision and its history for good. Returns how many answers went. */
export async function deleteDecision(db: Db, topic: string): Promise<{ deleted: number }> {
  const rows = await db.query("delete from decisions where topic = $1 returning id", [topicName(topic)]);
  return { deleted: rows.length };
}

/** What Matthew sees if he has to approve saving one. */
export function savePrompt({ topic, decision, reason }: NewDecision): string {
  return `Save your decision on ${topicName(topic)}: "${decision.trim()}"${reason?.trim() ? `, because "${reason.trim()}"` : ""}?`;
}

/** What Matthew sees before one is erased. */
export function deletePrompt(topic: string): string {
  return `Delete your decision on ${topicName(topic)} and its history for good?`;
}
