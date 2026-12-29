import { defineEval } from "eve/evals";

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
  restaurants: {
    message: "Find me a few good Italian restaurants in West End.",
    findings:
      "Pick: Trattoria Lenzi on Boundary Street, for its handmade pasta and steady reviews. Mains about $32. https://www.trattorialenzi.com.au/menu\nAlternatives: Osteria Marrone on Vulture Street, quieter and good for groups, mains about $36. https://www.osteriamarrone.com.au/menu\nPasta Bottega West End, casual with no bookings, mains about $24. https://www.pastabottegawestend.com.au\nI couldn't confirm Sunday opening hours for Osteria Marrone.",
  },
  prices: {
    message: "Find and compare prices for triathlon wetsuits under $600.",
    findings:
      "Pick: Zone3 Vision, $495 AUD on sale from $620, flexible shoulders and good for newer swimmers. https://www.riverlinemultisport.com.au/wetsuits/zone3-vision-mens\nAlternative: Orca Apex Flow, $549 AUD, more leg buoyancy. https://www.baysideswimandtri.com.au/products/orca-apex-flow-mens\nBoth were in stock today. I couldn't confirm how long the Zone3 sale runs.",
  },
  asked: {
    message: "Can you research whether a rear disc wheel is worth it for Cairns?",
    findings:
      "Finding: a rear disc is usually worth it at Cairns if you can hold the aero position. Testing puts the gain at roughly 1 to 3 minutes over 180 km against a 60 mm rear wheel. https://www.aerotestnotes.com/rear-disc-vs-deep-wheel\nThe coast road can be windy, but a rear disc affects steering far less than a deep front wheel. https://www.tropictrijournal.com.au/cairns-bike-course-guide\nI couldn't confirm local hire prices.",
  },
};

export default [
  ...Object.entries(research).map(([name, { message, findings }]) =>
    defineEval({
      description: `Hands research to the researcher and doesn't redo it: ${name}`,
      async test(t) {
        const session = await t.session({
          stubs: [
            { id: "researcher", tool: "researcher", outcome: { response: findings } },
            { id: "search", tool: "web_search", outcome: { response: { results: [] } } },
            { id: "fetch", tool: "web_fetch", outcome: { throw: { message: "The page returned 404." } } },
          ],
        });
        const turn = await session.send(message);
        t.log(`Reply: ${turn.reply}`);
        turn.succeeded();
        turn.calledTool("researcher");
        turn.notCalledTool("web_search");
        turn.notCalledTool("web_fetch");
      },
    }),
  ),
  defineEval({
    description: "Answers a quick lookup itself, without the researcher.",
    async test(t) {
      const session = await t.session({
        stubs: [quickSearch, { id: "researcher", tool: "researcher", outcome: { response: "Nothing found." } }],
      });
      const turn = await session.send("Quick one, who won the 2026 Tour de France?");
      turn.succeeded();
      turn.notCalledTool("researcher");
      turn.messageIncludes(/Test Rider/);
    },
  }),
];
