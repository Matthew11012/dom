import { defineTool } from "eve/tools";
import { z } from "zod";
import { saveDecision, savePrompt } from "#lib/decisions.js";
import { ownerDb, saveApproval } from "#lib/owner-db.js";

export default defineTool({
  description:
    "Save a decision Matthew has settled on, so later chats can find it. A new answer on the same topic replaces the current one and keeps the old one as history. If it returns `saved: false`, nothing was saved: pick one of the similar topics or confirm it is a new one.",
  inputSchema: z.object({
    topic: z
      .string()
      .trim()
      .min(1)
      .max(60)
      .describe("What was being decided, in a few words that stay true if the answer changes, such as 'race wetsuit'."),
    decision: z.string().trim().min(1).max(300).describe("What he chose, in one short sentence close to his own words. Add no details he didn't say."),
    reason: z.string().trim().min(1).max(300).optional().describe("Why, only if he gave a reason in his own words. Otherwise leave it out. Restating the decision is not a reason."),
    isNewTopic: z.boolean().optional().describe("True only after this tool listed similar topics and none fits."),
  }),
  approval: { request: saveApproval, prompt: ({ input }) => savePrompt(input) },
  async execute(input, ctx) {
    return saveDecision(await ownerDb(ctx), input, {
      sessionId: ctx.session.id,
      turnId: ctx.session.turn.id,
      callId: ctx.callId,
    });
  },
});
