import { defineTool } from "eve/tools";
import { z } from "zod";
import { listChangeApproval, ownerDb } from "#lib/list-access.js";
import { addItems, addPrompt } from "#lib/lists.js";

export default defineTool({
  description:
    "Add items to Matthew's lists. A new list name creates that list. An item already open on the list isn't added again and comes back under `alreadyOpen`. This never texts him at a set time: use a reminder for that.",
  inputSchema: z.object({
    items: z
      .array(
        z.object({
          text: z.string().trim().min(1).max(200).describe("Short, such as 'renew rego'. Leave the due date out."),
          list: z.string().trim().min(1).max(40).default("tasks").describe("'tasks', 'shopping' or a list he names."),
          dueOn: z.iso.date().optional().describe("Brisbane date it is due, YYYY-MM-DD, only if he gave one."),
        }),
      )
      .min(1)
      .max(30),
  }),
  approval: { request: listChangeApproval, prompt: ({ input }) => addPrompt(input.items) },
  async execute({ items }, ctx) {
    return addItems(await ownerDb(ctx), items);
  },
});
