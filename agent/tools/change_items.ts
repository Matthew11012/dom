import { defineTool } from "eve/tools";
import { z } from "zod";
import { listChangeApproval, ownerDb } from "#lib/list-access.js";
import { changeItems, changePrompt } from "#lib/lists.js";

export default defineTool({
  description:
    "Tick off, reopen, reword, move, re-date or remove items on Matthew's lists. Get each item's id and text from `list_items` or `add_items` first. Removed items are hidden, not erased, so they can be reopened.",
  inputSchema: z.object({
    changes: z
      .array(
        z
          .object({
            id: z.number().int().positive().max(2_147_483_647),
            item: z.string().min(1).max(200).describe("The item's current text, exactly as listed."),
            status: z.enum(["open", "done", "removed"]).optional(),
            newText: z.string().trim().min(1).max(200).optional(),
            list: z.string().trim().min(1).max(40).optional().describe("The list to move it to."),
            dueOn: z.iso.date().nullable().optional().describe("New due date, YYYY-MM-DD, or null to clear it."),
          })
          .refine(
            ({ status, newText, list, dueOn }) => [status, newText, list, dueOn].some((value) => value !== undefined),
            "Say what to change.",
          ),
      )
      .min(1)
      .max(50),
  }),
  approval: { request: listChangeApproval, prompt: ({ input }) => changePrompt(input.changes) },
  async execute({ changes }, ctx) {
    return changeItems(await ownerDb(ctx), changes);
  },
});
