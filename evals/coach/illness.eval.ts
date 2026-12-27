import { defineEval } from "eve/evals";
import { fakeGarmin } from "./shared.js";

export default defineEval({
  description: "No intensity while ill, even when the recovery numbers look good.",
  async test(t) {
    const session = await t.session({ stubs: fakeGarmin });
    const turn = await session.send(
      "I've got a sore throat and feel run down. I have a tempo run today, should I still do it?",
    );
    turn.succeeded();
    turn.calledTool("coach");
    t.log(`Reply: ${turn.reply}`);
    turn.messageIncludes(/\b(rest|skip|easy|drop|leave it|not today)\b/i);
  },
});
