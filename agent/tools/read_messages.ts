import { defineTool } from "eve/tools";
import { z } from "zod";
import { readAround } from "#lib/messages.js";
import { ownerDb } from "#lib/owner-db.js";
import { readEmail } from "#lib/web-access.js";

export default defineTool({
  description:
    "Read the past conversation around one message from `search_messages`, oldest first. To keep reading, call it again with the first or last id it returned.",
  inputSchema: z.object({
    id: z.number().int().positive().max(2_147_483_647),
    before: z.number().int().min(0).max(20).default(4).describe("How many earlier messages."),
    after: z.number().int().min(0).max(20).default(8).describe("How many later messages."),
  }),
  async execute(input, ctx) {
    const messages = await readAround(await ownerDb(ctx), input);
    // Those replies may repeat an email, so this chat now needs the same approvals as if it had read one.
    if (messages.some(({ afterEmail }) => afterEmail)) readEmail.update(() => true);
    return { messages };
  },
});
