import { defineTool } from "eve/tools";
import { z } from "zod";
import { ownerDb } from "#lib/list-access.js";
import { listItems } from "#lib/lists.js";
import { homeDate } from "#lib/time.js";

export default defineTool({
  description:
    "Show Matthew's lists and open tasks, such as shopping or things he needs to do. Without `list` it returns every list. Open items come soonest due first.",
  inputSchema: z.object({
    list: z.string().min(1).max(40).optional().describe("One list, such as 'tasks' or 'shopping'."),
    status: z.enum(["open", "done", "removed"]).default("open"),
    dueBy: z.iso.date().optional().describe("Only items due on or before this date, YYYY-MM-DD."),
  }),
  async execute(input, ctx) {
    return { today: homeDate(), ...(await listItems(await ownerDb(ctx), input)) };
  },
});
