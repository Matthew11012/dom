import { isChannel } from "eve/channels";
import { defineDynamicSchedules } from "eve/schedules";
import { z } from "zod";
import photon from "../channels/photon.js";
import { briefPrompt, hasLastNight, isLatest } from "#lib/brief.js";
import { garminGet } from "#lib/garmin.js";
import { isOwner, ownerScope } from "#lib/owner.js";
import { homeDate, homeHour, homeTime } from "#lib/time.js";
import type { SleepSummaries } from "#lib/training.js";

// Garmin's personal API can't notify Dom, so this checks for last night's sleep through the morning.
// It is turned on from the iMessage chat, which is how it knows where to send. See tools/morning_brief.ts.
export default defineDynamicSchedules({
  inputSchema: z.object({}).strict(),
  tool: false,
  scope: ({ session }) => ownerScope(session.auth.current?.subject),
  preparePayload(_input, { channel }) {
    const threadId = isChannel(channel, photon) ? channel.metadata.threadId : null;
    if (!threadId) throw new Error("The morning brief can only be turned on from the iMessage chat.");
    return { threadId };
  },
  auth: ({ principal }) => (isOwner(principal.subject ?? "") ? { attributes: {} } : null),
  async run({ payload, auth, to }) {
    const today = homeDate();
    const gotSleep = await lastNightIsIn(auth.subject, today);
    if (!gotSleep && !isLatest(homeHour())) return;
    await to(photon, { adapterName: "imessage", threadId: payload.threadId }).send(
      briefPrompt(homeTime(), gotSleep),
      // The chat ignores a key it has seen, so later checks the same morning send nothing.
      { idempotencyKey: `morning-brief:${today}` },
    );
  },
});

async function lastNightIsIn(subject: string | undefined, today: string): Promise<boolean> {
  const caller = { session: { auth: { current: { subject } } }, abortSignal: AbortSignal.timeout(30_000) };
  try {
    const sleep = await garminGet<SleepSummaries>(
      caller,
      "/sleep-service/sleep/dailySleepSummariesByDate",
      { startDate: today, endDate: today },
    );
    return hasLastNight(sleep, today);
  } catch (error) {
    // The next check tries again. If Garmin is still failing at the latest time, the brief says so.
    console.warn(`morning brief: ${error instanceof Error ? error.message : error}`);
    return false;
  }
}
