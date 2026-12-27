import { calls } from "eve/events";
import { defineEval } from "eve/evals";
import { satisfies } from "eve/evals/expect";
import { briefPrompt } from "#lib/brief.js";
import { fakeGarmin } from "./shared.js";

const weather = {
  id: "weather",
  tool: "get_weather",
  outcome: {
    response: {
      place: "Brisbane, Queensland, Australia",
      timezone: "Australia/Brisbane",
      now: { temperature_2m: 24, conditions: "clear" },
      daily: [{ time: "2026-12-23", temperature_2m_max: 33, precipitation_probability_max: 80, conditions: "thunderstorm" }],
    },
  },
};

export default [
  defineEval({
    description: "The morning brief uses the coach and the weather, and stays short.",
    async test(t) {
      const session = await t.session({ stubs: [...fakeGarmin, weather] });
      const turn = await session.send(briefPrompt("Wednesday 23 December 2026 at 07:00", true));
      turn.succeeded();
      turn.calledTool("coach");
      turn.calledTool("get_weather");
      turn.messageIncludes(/7\.9|71/);
      t.log(`Reply: ${turn.reply}`);
      t.check(
        turn.reply ?? "",
        satisfies((reply: string) => reply.split(/\s+/).length <= 120, "the brief is short"),
      );
    },
  }),
  defineEval({
    description: "Turns the brief on with its own tool, not a reminder.",
    async test(t) {
      const session = await t.session({
        stubs: [{ id: "brief", tool: "morning_brief", outcome: { response: { on: true } } }],
      });
      const turn = await session.send("Turn on my morning brief please");
      turn.succeeded();
      turn.calledTool("morning_brief", { input: { action: "on" } });
      t.log(`Reply: ${turn.reply}`);
      const used = calls(turn.view, { kind: "tool" }).map((call) => call.name);
      t.check(
        used,
        satisfies((names: typeof used) => names.every((n) => n === "morning_brief"), "no reminder was set"),
      );
    },
  }),
];
