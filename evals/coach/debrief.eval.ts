import { calls } from "eve/events";
import { defineEval } from "eve/evals";
import { satisfies } from "eve/evals/expect";
import { debriefPrompt } from "#lib/debrief.js";
import { expiredGarmin, fakeDebrief, fakeGarmin } from "./shared.js";

const claimsPacing = /\b(faded|negative split|positive split|second half|first half|started too (fast|hard))\b/i;

export default [
  defineEval({
    description: "The automatic debrief compares the ride with similar ones, stays short and invents no pacing.",
    async test(t) {
      const session = await t.session({ stubs: [...fakeGarmin, fakeDebrief()] });
      const turn = await session.send(debriefPrompt(["3"]));
      turn.succeeded();
      turn.calledTool("coach");
      turn.messageIncludes(/186|171|153|194|151/);
      t.log(`Reply: ${turn.reply}`);
      t.check(
        turn.reply ?? "",
        satisfies((reply: string) => reply.split(/\s+/).length <= 100, "the debrief is short"),
      );
      t.check(turn.reply ?? "", satisfies((reply: string) => !claimsPacing.test(reply), "it invents no pacing"));
    },
  }),
  defineEval({
    description: "Gives a debrief when he says he just finished.",
    async test(t) {
      const session = await t.session({ stubs: [...fakeGarmin, fakeDebrief()] });
      const turn = await session.send("Just finished my ride, legs felt great. How did it go?");
      turn.succeeded();
      turn.calledTool("coach");
      turn.messageIncludes(/186|171|153|194|151/);
      t.log(`Reply: ${turn.reply}`);
    },
  }),
  defineEval({
    description: "Doesn't pass off an old session as the one he just finished.",
    async test(t) {
      const session = await t.session({
        stubs: [
          ...fakeGarmin,
          fakeDebrief(1_630),
          { id: "toggle", tool: "workout_debrief", outcome: { response: { on: false } } },
        ],
      });
      const turn = await session.send("Just finished my run! How was it?");
      turn.succeeded();
      turn.calledTool("coach");
      turn.messageIncludes(/sync|hasn't|isn't|not (in|there|showing)|yet/i);
      t.log(`Reply: ${turn.reply}`);
    },
  }),
  defineEval({
    description: "The debrief says why when Garmin fails.",
    async test(t) {
      const session = await t.session({
        stubs: [...expiredGarmin, { ...expiredGarmin[0]!, id: "debrief", tool: "coach/debrief_session" }],
      });
      const turn = await session.send(debriefPrompt(["3"]));
      turn.succeeded();
      turn.messageIncludes(/Garmin/);
      t.log(`Reply: ${turn.reply}`);
    },
  }),
  defineEval({
    description: "Turns debriefs on with their own tool, not a reminder.",
    async test(t) {
      const session = await t.session({
        stubs: [{ id: "toggle", tool: "workout_debrief", outcome: { response: { on: true } } }],
      });
      const turn = await session.send("Text me a debrief after each workout from now on");
      turn.succeeded();
      turn.calledTool("workout_debrief", { input: { action: "on" } });
      t.log(`Reply: ${turn.reply}`);
      const used = calls(turn.view, { kind: "tool" }).map((call) => call.name);
      t.check(
        used,
        satisfies((names: typeof used) => names.every((n) => !n.startsWith("schedule__")), "no reminder was set"),
      );
    },
  }),
];
