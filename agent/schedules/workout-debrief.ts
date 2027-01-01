import { isChannel } from "eve/channels";
import { defineDynamicSchedules } from "eve/schedules";
import { z } from "zod";
import photon from "../channels/photon.js";
import { searchActivities } from "#lib/coach-data.js";
import { debriefPrompt } from "#lib/debrief.js";
import { markDebriefed, readDebriefed } from "#lib/debrief-store.js";
import type { GarminCaller } from "#lib/garmin.js";
import { isOwner, ownerScope } from "#lib/owner.js";
import { homeDate } from "#lib/time.js";
import { newSessions, spanOf } from "#lib/training.js";

// Garmin's personal API can't notify Dom, so this looks for new sessions itself. No model runs until
// there is one. Turned on from iMessage with tools/workout_debrief.ts, like brief.ts.
export default defineDynamicSchedules({
  inputSchema: z.object({}).strict(),
  tool: false,
  scope: ({ session }) => ownerScope(session.auth.current?.subject),
  preparePayload(_input, { channel }) {
    const threadId = isChannel(channel, photon) ? channel.metadata.threadId : null;
    if (!threadId) throw new Error("Workout debriefs can only be turned on from the iMessage chat.");
    // Sessions from before he turned it on don't get a text.
    return { threadId, since: Date.now() };
  },
  auth: ({ principal }) => (isOwner(principal.subject ?? "") ? { attributes: {} } : null),
  async run({ payload, auth, to }) {
    const caller = { session: { auth: { current: auth } }, abortSignal: AbortSignal.timeout(60_000) };
    const found = await findNew(caller, payload.since);
    if (found.length === 0) return;
    const ids = found.map((activity) => String(activity.activityId));
    await to(photon, { adapterName: "imessage", threadId: payload.threadId }).send(debriefPrompt(ids), {
      // If saving below fails, the next check reaches the same session, which ignores it.
      idempotencyKey: `workout-debrief:${ids.join(",")}`,
    });
    await markDebriefed(found.map(spanOf), AbortSignal.timeout(30_000));
  },
});

/** A failure only skips this check. If Garmin keeps failing, the morning brief says so. */
async function findNew(caller: GarminCaller, since: number) {
  try {
    const raw = await searchActivities(caller, homeDate(1), homeDate());
    // Most checks find nothing recent, and then storage isn't read.
    if (newSessions(raw, since, [], Date.now()).length === 0) return [];
    return newSessions(raw, since, await readDebriefed(caller.abortSignal), Date.now());
  } catch (error) {
    console.warn(`workout debrief: ${error instanceof Error ? error.message : error}`);
    return [];
  }
}
