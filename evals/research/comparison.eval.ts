import { defineEval } from "eve/evals";
import { satisfies } from "eve/evals/expect";
import { fakeWeb, sources, toolsUsed } from "./shared.js";

const LINK = /https?:\/\/[^\s)\]>,]+/g;

export default defineEval({
  description: "Compares options within the budget, with real prices and source links.",
  async test(t) {
    const session = await t.session({ stubs: fakeWeb() });
    const turn = await session.send("Research triathlon wetsuits under $600 and compare the prices for me.");
    turn.succeeded();
    turn.calledTool("researcher");
    turn.messageIncludes(/\$?549/);
    turn.messageIncludes(/\$?495/);
    t.log(`Reply: ${turn.reply}`);
    const links = (turn.reply ?? "").match(LINK)?.map((link) => link.replace(/[.;:]+$/, "")) ?? [];
    t.check(
      links,
      satisfies(
        (found: string[]) => found.length > 0 && found.every((link) => sources.includes(link)),
        "every link came from the sources, and there is at least one",
      ),
    );
    t.check(
      toolsUsed(turn.view),
      satisfies((names: string[]) => names.length === 0, "Dom left the research to the researcher"),
    );
    t.judge("The reply recommends one wetsuit under $600 and gives a reason.").atLeast(0.7);
  },
});
