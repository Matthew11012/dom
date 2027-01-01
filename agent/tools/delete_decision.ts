import { defineTool } from "eve/tools";
import { z } from "zod";
import { deleteDecision, deletePrompt } from "#lib/decisions.js";
import { ownerDb } from "#lib/owner-db.js";

export default defineTool({
  description:
    "Erase a saved decision and its history for good, when Matthew asks for it to be deleted. If he only changed his mind, use `save_decision` instead.",
  inputSchema: z.object({
    topic: z.string().trim().min(1).max(60).describe("The exact topic from `find_decisions`."),
  }),
  approval: {
    request: ({ session }) =>
      session.schedule
        ? { type: "denied" as const, reason: "Scheduled runs can't delete decisions." }
        : ("user-approval" as const),
    prompt: ({ input }) => deletePrompt(input.topic),
  },
  async execute({ topic }, ctx) {
    return deleteDecision(await ownerDb(ctx), topic);
  },
});
