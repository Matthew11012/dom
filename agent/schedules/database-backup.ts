import { inMemory } from "eve/memory/file";
import { vercelBlob } from "eve/memory/file/vercel";
import { defineSchedule } from "eve/schedules";
import { COPIES, slotFor, takeBackup } from "#lib/backup.js";
import { db } from "#lib/db.js";

// Private storage: the backup holds his messages.
const store = process.env.VERCEL ? vercelBlob({ prefix: "dom/database-backup" }) : inMemory();

/**
 * Copies the database to the private Blob store every week, because Neon's free plan restores only the
 * last 6 hours. No model runs. A failure throws, so the run shows as failed in Vercel. To put a copy
 * back, see scripts/restore-backup.ts.
 */
export default defineSchedule({
  cron: "0 3 * * 0",
  timezone: "Australia/Brisbane",
  async run() {
    const now = new Date();
    const key = slotFor(now);
    const signal = AbortSignal.timeout(60_000);
    const backup = await takeBackup(await db(), now);
    const current = await store.read({ key, signal });
    await store.write({ key, content: JSON.stringify(backup), expectedVersion: current?.version ?? null, signal });
    const counts = Object.entries(backup.tables).map(([table, rows]) => `${rows.length} ${table}`);
    console.info(`database backup: saved ${counts.join(", ")} as ${key} of ${COPIES}`);
  },
});
