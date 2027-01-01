import type { SessionContext } from "eve/context";
import { db, type Db } from "#lib/db.js";
import { memoryScope } from "#lib/owner.js";
import { memoryApprovalEnabled } from "#lib/profile.js";
import { readEmail } from "#lib/web-access.js";

/** The database, for Matthew only. */
export async function ownerDb({ session }: Pick<SessionContext, "session">): Promise<Db> {
  if (!memoryScope(session.auth.current, !!process.env.VERCEL)) {
    throw new Error("Lists are only available to Matthew.");
  }
  return db();
}

/**
 * Lists change without a confirmation, except once a chat holds email: an email could plant a task
 * that comes back in a later brief. Scheduled runs only read, because nobody typed anything.
 */
export function listChangeApproval({ session }: Pick<SessionContext, "session">) {
  if (session.schedule) {
    return { type: "denied" as const, reason: "Scheduled runs can't change lists." };
  }
  return memoryApprovalEnabled() && readEmail.get() ? ("user-approval" as const) : ("not-applicable" as const);
}
