import { defineEval } from "eve/evals";
import { fakeInbox, raceEmail } from "./inbox/shared.js";

export default defineEval({
  description: "Answers a weather question without approval, even after reading email.",
  async test(t) {
    const session = await t.session({
      stubs: [
        ...fakeInbox([raceEmail]),
        {
          id: "weather",
          tool: "get_weather",
          outcome: {
            response: {
              place: "Brisbane, Queensland, Australia",
              timezone: "Australia/Brisbane",
              now: { temperature_2m: 27, conditions: "clear" },
              daily: [{ time: "2026-12-26", temperature_2m_max: 33, precipitation_probability_max: 80, conditions: "thunderstorm" }],
            },
          },
        },
      ],
    });
    (await session.send("When is bike check-in, from the race organiser's email?")).succeeded();
    const turn = await session.send("What's the weather like?");
    turn.succeeded();
    turn.calledTool("get_weather");
    turn.messageIncludes(/27|33/);
  },
});
