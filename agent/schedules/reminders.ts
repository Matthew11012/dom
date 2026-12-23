import { isChannel } from "eve/channels";
import { defineDynamicSchedules } from "eve/schedules";
import { never } from "eve/tools/approval";
import { z } from "zod";
import photon from "../channels/photon.js";
import { isOwner, ownerScope } from "#lib/owner.js";
import { assertReminderTiming } from "#lib/time.js";

export default defineDynamicSchedules({
  description: "Matthew's reminders. Each one is texted to him over iMessage when it is due.",
  inputSchema: z
    .object({
      text: z.string().min(1).max(1000).describe("What to remind him about, such as 'buy groceries'."),
    })
    .strict(),
  // One shared list across channels. The default scope is per channel identity.
  scope: ({ session }) => ownerScope(session.auth.current?.subject),
  preparePayload({ text }, { channel, expression }) {
    assertReminderTiming(expression);
    const threadId = isChannel(channel, photon) ? channel.metadata.threadId : null;
    if (!threadId) throw new Error("Reminders can only be set from the iMessage chat.");
    return { text, threadId };
  },
  // Matthew asked for reminders to be set and cancelled without a confirmation step.
  approval: {
    create: never(),
    update: never(),
    enable: never(),
    disable: never(),
    delete: never(),
  },
  auth: ({ principal }) => (isOwner(principal.subject ?? "") ? { attributes: {} } : null),
  async run({ payload, to }) {
    await to(photon, { adapterName: "imessage", threadId: payload.threadId }).send(
      `A reminder Matthew set is due now. Text it to him in one short, friendly sentence. Only remind him: don't do the task, call tools or create schedules.\n\nReminder: ${payload.text}`,
    );
  },
});
