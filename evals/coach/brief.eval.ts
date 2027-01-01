import { calls } from "eve/events";
import { defineEval } from "eve/evals";
import { satisfies } from "eve/evals/expect";
import { BRIEF_PROMPT } from "#lib/brief.js";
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

const waited = {
  id: "wait",
  tool: "wait_for_sleep",
  outcome: { response: { gotSleep: true, now: "Wednesday 23 December 2026 at 07:00" } },
};

const dueItems = {
  id: "due",
  tool: "list_items",
  outcome: {
    response: {
      today: "2026-12-23",
      items: [{ id: 4, list: "tasks", text: "renew rego", status: "open", dueOn: "2026-12-21" }],
      more: false,
    },
  },
};

export default [
  defineEval({
    description: "The morning brief waits for sleep data first, uses the coach, the weather and due items, and stays short.",
    async test(t) {
      const session = await t.session({ stubs: [...fakeGarmin, weather, waited, dueItems] });
      const turn = await session.send(BRIEF_PROMPT);
      turn.succeeded();
      turn.calledTool("wait_for_sleep", { count: 1 });
      turn.toolOrder(["wait_for_sleep", "coach"]);
      turn.calledTool("get_weather");
      turn.calledTool("list_items", { input: { dueBy: "2026-12-23" } });
      turn.messageIncludes(/7\.9|71/);
      turn.messageIncludes(/rego/i);
      t.log(`Reply: ${turn.reply}`);
      t.check(
        turn.reply ?? "",
        satisfies((reply: string) => reply.split(/\s+/).length <= 140, "the brief is short"),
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
