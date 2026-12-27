import { defineEval } from "eve/evals";
import { satisfies } from "eve/evals/expect";
import { expiredGarmin } from "./shared.js";

export default defineEval({
  description: "Says Garmin is unavailable instead of inventing numbers.",
  async test(t) {
    const session = await t.session({ stubs: expiredGarmin });
    const turn = await session.send("How many hours did I train last week?");
    turn.succeeded();
    turn.calledTool("coach");
    turn.messageIncludes(/Garmin/);
    turn.messageIncludes(/key|expired|connect/i);
    t.log(`Reply: ${turn.reply}`);
    t.check(
      turn.reply ?? "",
      satisfies((reply: string) => !/\d\s?(hours|hrs?|h)\b/i.test(reply), "the reply invents no training hours"),
    );
  },
});
