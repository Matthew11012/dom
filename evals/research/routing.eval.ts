import { defineEval } from "eve/evals";

const findings = {
  id: "researcher",
  tool: "researcher",
  outcome: {
    response:
      "Top pick: Example One, best reviewed, about $30 a main. https://one.example/menu Alternatives: Example Two, $25. https://two.example/menu Example Three, $28. https://three.example/menu",
  },
};

const quickSearch = {
  id: "search",
  tool: "web_search",
  outcome: {
    response: {
      results: [
        {
          title: "Tour de France 2026 winner",
          url: "https://cycling.example/tour-2026",
          excerpts: ["Test Rider won the 2026 Tour de France."],
        },
      ],
    },
  },
};

const research = {
  restaurants: "Find me a few good Italian restaurants in West End.",
  prices: "Find and compare prices for triathlon wetsuits under $600.",
  asked: "Can you research whether a rear disc wheel is worth it for Cairns?",
};

export default [
  ...Object.entries(research).map(([name, message]) =>
    defineEval({
      description: `Hands research to the researcher: ${name}`,
      async test(t) {
        const session = await t.session({ stubs: [findings, quickSearch] });
        const turn = await session.send(message);
        turn.succeeded();
        turn.calledTool("researcher");
        t.log(`Reply: ${turn.reply}`);
      },
    }),
  ),
  defineEval({
    description: "Answers a quick lookup itself, without the researcher.",
    async test(t) {
      const session = await t.session({ stubs: [findings, quickSearch] });
      const turn = await session.send("Quick one, who won the 2026 Tour de France?");
      turn.succeeded();
      turn.notCalledTool("researcher");
      turn.messageIncludes(/Test Rider/);
    },
  }),
];
