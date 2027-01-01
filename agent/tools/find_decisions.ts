import { defineTool } from "eve/tools";
import { z } from "zod";
import { findDecisions } from "#lib/decisions.js";
import { ownerDb } from "#lib/owner-db.js";

export default defineTool({
  description:
    "Look up what Matthew has decided, in any chat. Each result is the current answer, with its reason, date and earlier answers. If nothing matches, it returns every saved topic, so you can look again with a topic that fits.",
  inputSchema: z.object({
    about: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .optional()
      .describe("A few words on the subject. Any of them can match. Leave out to see the latest decisions."),
  }),
  async execute({ about }, ctx) {
    return findDecisions(await ownerDb(ctx), about);
  },
});
