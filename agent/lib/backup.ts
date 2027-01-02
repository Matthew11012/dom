import type { Db } from "./db.js";

/** Every table. A test fails if the database has one that isn't here. */
export const TABLES = ["items", "decisions", "messages"] as const;

/** Weekly copies kept. The newest replaces the oldest, so nothing deleted stays in one for longer. */
export const COPIES = 4;

export interface Backup {
  takenAt: string;
  tables: Record<string, Record<string, unknown>[]>;
}

/** Which copy a week overwrites. Running twice in a week writes the same one. */
export function slotFor(now: Date): string {
  const week = Math.floor(now.getTime() / (7 * 86_400_000));
  return `copy-${(week % COPIES) + 1}`;
}

/** All rows, read in one statement so the tables match each other. */
export async function takeBackup(db: Db, now = new Date()): Promise<Backup> {
  const [row] = await db.query<Record<string, Record<string, unknown>[]>>(
    `select ${TABLES.map((table) => `(select coalesce(json_agg(t order by t.id), '[]') from ${table} t) as ${table}`).join(", ")}`,
  );
  return { takenAt: now.toISOString(), tables: row! };
}

/** SQL that puts a backup's rows back. Rows that are already there stay as they are. Run it in a transaction. */
export function restoreStatements(backup: Backup): { text: string; params: unknown[] }[] {
  return TABLES.flatMap((table) => [
    {
      text: `insert into ${table} overriding system value
             select * from json_populate_recordset(null::${table}, $1::json) on conflict do nothing`,
      params: [JSON.stringify(backup.tables[table] ?? [])],
    },
    // New rows must not reuse a restored id.
    {
      text: `select setval(pg_get_serial_sequence('${table}', 'id'), greatest((select max(id) from ${table}), 1),
             exists (select from ${table}))`,
      params: [],
    },
  ]);
}
