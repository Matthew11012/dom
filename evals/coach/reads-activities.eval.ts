import { defineEval } from "eve/evals";
import { fakeGarmin } from "./shared.js";

export default defineEval({
  description: "Answers a training question from Garmin data, through the coach.",
  async test(t) {
    const session = await t.session({ stubs: fakeGarmin });
    const turn = await session.send("How far did I ride last week?");
    turn.succeeded();
    turn.calledTool("coach");
    t.log(`Reply: ${turn.reply}`);
    turn.messageIncludes(/92(\.4)?\s?(km|k\b)/i);
  },
});
