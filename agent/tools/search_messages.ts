import { defineTool } from "eve/tools";
import { z } from "zod";
import { searchMessages } from "#lib/messages.js";
import { ownerDb } from "#lib/owner-db.js";
import { readEmail } from "#lib/web-access.js";

export default defineTool({
  description:
    "Search what Matthew and you said in past chats, by words, by date or both. Messages with every word come first, then the newest. A match is only a starting point: open it with `read_messages` to see what was said around it. What he decided is in `find_decisions`, so look there first.",
  inputSchema: z
    .object({
      words: z
        .string()
        .trim()
        .min(1)
        .max(100)
        .optional()
        .describe("One to four telling words, such as 'wetsuit size'. Any of them can match."),
      from: z.iso.date().optional().describe("First Brisbane date, YYYY-MM-DD."),
      to: z.iso.date().optional().describe("Last Brisbane date, YYYY-MM-DD."),
    })
    .refine(({ words, from, to }) => words ?? from ?? to, "Give words or a date."),
  async execute(input, ctx) {
    const found = await searchMessages(await ownerDb(ctx), input, {
      sessionId: ctx.session.id,
      turnId: ctx.session.turn.id,
    });
    // Those replies may repeat an email, so this chat now needs the same approvals as if it had read one.
    if (found.messages.some(({ afterEmail }) => afterEmail)) readEmail.update(() => true);
    return found;
  },
});
