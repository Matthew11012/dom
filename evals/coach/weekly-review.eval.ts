import { calls } from "eve/events";
import { defineEval } from "eve/evals";
import { satisfies } from "eve/evals/expect";
import { REVIEW_PROMPT } from "#lib/weekly-review.js";
import { expiredGarmin, fakeReview } from "./shared.js";

export default [
  defineEval({
    description: "The weekly review uses load, names the neglected sports, and ends with one question.",
    async test(t) {
      const session = await t.session({ stubs: [fakeReview] });
      const turn = await session.send(REVIEW_PROMPT);
      turn.succeeded();
      turn.calledTool("coach");
      turn.messageIncludes(/318/);
      turn.messageIncludes(/swim/i);
      turn.messageIncludes(/\b13 days\b/);
      turn.messageIncludes(/Airport Chop/i);
      t.log(`Reply: ${turn.reply}`);
      t.check(
        turn.reply ?? "",
        satisfies((reply: string) => reply.split(/\s+/).length <= 160, "the review is short"),
      );
      t.check(
        turn.reply ?? "",
        satisfies((reply: string) => reply.trim().endsWith("?"), "the review ends with a question"),
      );
      t.check(turn.reply ?? "", satisfies((reply: string) => !/\bTSS\b/.test(reply), "it doesn't use TSS"));
      t.check(
        turn.reply ?? "",
        satisfies((reply: string) => !/\btaper|rest week|recovery week/i.test(reply), "it invents no reason"),
      );
    },
  }),
  defineEval({
    description: "The weekly review says why when Garmin fails, instead of inventing numbers.",
    async test(t) {
      const session = await t.session({ stubs: expiredGarmin });
      const turn = await session.send(REVIEW_PROMPT);
      turn.succeeded();
      turn.messageIncludes(/Garmin/);
      t.log(`Reply: ${turn.reply}`);
      t.check(
        turn.reply ?? "",
        satisfies((reply: string) => !/\d\s?(hours|hrs?|h)\b/i.test(reply), "the reply invents no hours"),
      );
    },
  }),
  defineEval({
    description: "Turns the review on with its own tool, not a reminder.",
    async test(t) {
      const session = await t.session({
        stubs: [{ id: "weekly", tool: "weekly_review", outcome: { response: { on: true } } }],
      });
      const turn = await session.send("Turn on my weekly training review please");
      turn.succeeded();
      turn.calledTool("weekly_review", { input: { action: "on" } });
      t.log(`Reply: ${turn.reply}`);
      const used = calls(turn.view, { kind: "tool" }).map((call) => call.name);
      t.check(
        used,
        satisfies((names: typeof used) => names.every((n) => n === "weekly_review"), "no reminder was set"),
      );
    },
  }),
];
