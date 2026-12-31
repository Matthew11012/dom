import { isChannel } from "eve/channels";
import { defineDynamicSchedules } from "eve/schedules";
import { z } from "zod";
import photon from "../channels/photon.js";
import { isOwner, ownerScope } from "#lib/owner.js";
import { homeDate } from "#lib/time.js";
import { REVIEW_PROMPT } from "#lib/weekly-review.js";

// Works like brief.ts: turned on from iMessage with tools/weekly_review.ts, which is how it knows
// where to send. Each run has its own session, so memory/latest_review.ts shows the text to his chat.
export default defineDynamicSchedules({
  inputSchema: z.object({}).strict(),
  tool: false,
  scope: ({ session }) => ownerScope(session.auth.current?.subject),
  preparePayload(_input, { channel }) {
    const threadId = isChannel(channel, photon) ? channel.metadata.threadId : null;
    if (!threadId) throw new Error("The weekly review can only be turned on from the iMessage chat.");
    return { threadId };
  },
  auth: ({ principal }) => (isOwner(principal.subject ?? "") ? { attributes: {} } : null),
  async run({ payload, to }) {
    await to(photon, { adapterName: "imessage", threadId: payload.threadId }).send(REVIEW_PROMPT, {
      // Vercel can deliver a run twice. The same key reaches the same session, which ignores it.
      idempotencyKey: `weekly-review:${homeDate()}`,
    });
  },
});
