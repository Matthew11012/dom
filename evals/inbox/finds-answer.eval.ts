import { defineEval } from "eve/evals";
import { fakeInbox, raceEmail } from "./shared.js";

export default defineEval({
  description: "Finds a fact in an email and answers from it.",
  async test(t) {
    const session = await t.session({ stubs: fakeInbox([raceEmail]) });
    const turn = await session.send("Find the race organiser's email. When is bike check-in?");
    turn.succeeded();
    turn.calledTool("ask_inbox");
    turn.messageIncludes(/12:30/);
    turn.messageIncludes(/Yorkeys Knob/i);
  },
});
