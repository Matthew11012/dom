import { createRequire } from "node:module";
import { join } from "node:path";

/** The little of Postgres Dom needs. Neon in production, PGlite in `eve dev`, evals and tests. */
export interface Db {
  query<Row>(text: string, params?: unknown[]): Promise<Row[]>;
}

/**
 * Creates the tables. It runs once in each new process, before the first query, so there is no separate
 * step to forget after a deploy. Every statement must be safe to repeat and must never drop data.
 */
export const SCHEMA = [
  // Two processes can start together, and "if not exists" alone can still clash.
  "select pg_advisory_xact_lock(7150001)",
  `create table if not exists items (
    id integer generated always as identity primary key,
    list text not null,
    text text not null,
    status text not null default 'open' check (status in ('open', 'done', 'removed')),
    due_on date,
    created_at timestamptz not null default now(),
    closed_at timestamptz
  )`,
  // An item is open only once per list, so a repeated step can't add it twice.
  "create unique index if not exists items_open on items (list, lower(text)) where status = 'open'",
  // One row per answer. The newest row for a topic is the current decision, and the rest are its history.
  `create table if not exists decisions (
    id integer generated always as identity primary key,
    topic text not null,
    decision text not null,
    reason text,
    session_id text not null,
    turn_id text not null,
    call_id text not null,
    decided_at timestamptz not null default now(),
    unique (session_id, call_id)
  )`,
  "create index if not exists decisions_topic on decisions (topic, id desc)",
  // What Matthew and Dom said. The event's place in the session identifies it, so a repeat adds nothing.
  `create table if not exists messages (
    id integer generated always as identity primary key,
    session_id text not null,
    turn_id text not null,
    line integer not null,
    part integer not null,
    author text not null check (author in ('matthew', 'dom')),
    schedule text,
    after_email boolean not null,
    text text not null,
    sent_at timestamptz not null,
    unique (session_id, line, part)
  )`,
  "create index if not exists messages_words on messages using gin (to_tsvector('english', text))",
];

let connection: Promise<Db> | undefined;

/** The shared connection. A failed start is forgotten, so the next call tries again. */
export function db(): Promise<Db> {
  connection ??= (process.env.VERCEL ? neonDb() : localDb()).catch((error) => {
    connection = undefined;
    throw error;
  });
  return connection;
}

async function neonDb(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Dom's database isn't connected: DATABASE_URL is missing.");
  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(url);
  await sql.transaction(SCHEMA.map((statement) => sql.query(statement)));
  return { query: async <Row>(text: string, params?: unknown[]) => (await sql.query(text, params)) as Row[] };
}

/** Postgres in memory, empty on every start. Off Vercel, nothing can reach Matthew's real data. */
export async function localDb(): Promise<Db> {
  // Loaded from the project folder at run time. Bundled, it can't find its data files, and it is a dev
  // dependency that must not ship.
  const require = createRequire(join(process.cwd(), "package.json"));
  const { PGlite } = require("@electric-sql/pglite") as typeof import("@electric-sql/pglite");
  const local = new PGlite();
  await local.transaction(async (tx) => {
    for (const statement of SCHEMA) await tx.query(statement);
  });
  return { query: async <Row>(text: string, params?: unknown[]) => (await local.query<Row>(text, params)).rows };
}
