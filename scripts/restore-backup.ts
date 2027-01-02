// Puts a weekly backup back into the database. Rows that are already there are left alone.
//
// 1. In Vercel, open Storage, then Dom's private Blob store, and download the newest file under
//    dom/database-backup/. Each is called MEMORY.md but holds JSON. Keep it out of this repository.
// 2. Run: DATABASE_URL="..." node scripts/restore-backup.ts <file>
import { readFile } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";
import { type Backup, restoreStatements, TABLES } from "../agent/lib/backup.ts";
import { SCHEMA } from "../agent/lib/db.ts";

const file = process.argv[2];
const url = process.env.DATABASE_URL;
if (!file || !url) {
  console.error('Usage: DATABASE_URL="..." node scripts/restore-backup.ts <backup file>');
  process.exit(1);
}
const backup: Backup = JSON.parse(await readFile(file, "utf8"));
const sql = neon(url);
await sql.transaction([
  ...SCHEMA.map((statement) => sql.query(statement)),
  ...restoreStatements(backup).map(({ text, params }) => sql.query(text, params)),
]);
console.log(`Restored the backup from ${backup.takenAt}:`);
for (const table of TABLES) console.log(`- ${table}: ${backup.tables[table]?.length ?? 0} rows in the backup`);
