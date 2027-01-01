import { defineTool } from "eve/tools";
import { z } from "zod";
import { deleteMessages, deleteMessagesPrompt } from "#lib/messages.js";
import { ownerDb } from "#lib/owner-db.js";

export default defineTool({
  description:
    "Erase saved messages for good, when Matthew asks for it. Get each id and text from `search_messages` or `read_messages` first.",
  inputSchema: z.object({
    messages: z
      .array(
        z.object({
          id: z.number().int().positive().max(2_147_483_647),
          text: z.string().trim().min(1).max(700).describe("The message's text as returned, or at least its first 60 characters."),
        }),
      )
      .min(1)
      .max(20),
  }),
  approval: {
    request: ({ session }) =>
      session.schedule
        ? { type: "denied" as const, reason: "Scheduled runs can't delete messages." }
        : ("user-approval" as const),
    prompt: ({ input }) => deleteMessagesPrompt(input.messages),
  },
  async execute({ messages }, ctx) {
    return deleteMessages(await ownerDb(ctx), messages);
  },
});
