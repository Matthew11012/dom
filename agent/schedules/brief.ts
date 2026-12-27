import { isChannel } from "eve/channels";
import { defineDynamicSchedules } from "eve/schedules";
import { z } from "zod";
import photon from "../channels/photon.js";
import { BRIEF_PROMPT } from "#lib/brief.js";
import { isOwner, ownerScope } from "#lib/owner.js";
import { homeDate } from "#lib/time.js";

// Garmin's personal API can't notify Dom, so each morning's run waits for the sleep data itself, in
// tools/wait_for_sleep.ts. eve gives the run its own session, so waiting never blocks his chat.
// It is turned on from iMessage, which is how it knows where to send. See tools/morning_brief.ts.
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
  async run({ payload, to }) {
    await to(photon, { adapterName: "imessage", threadId: payload.threadId }).send(BRIEF_PROMPT, {
      // Vercel can deliver a run twice. The same key reaches the same session, which ignores it.
      idempotencyKey: `morning-brief:${homeDate()}`,
    });
  },
});
