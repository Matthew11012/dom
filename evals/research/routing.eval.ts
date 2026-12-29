import { defineEval } from "eve/evals";

const poolHours =
  "Riverbend Aquatic Centre, Brisbane. 50 m outdoor pool, heated to 27 degrees. Opening hours: Monday to Friday 5:15am to 7:30pm, Saturday 6:00am to 5:00pm, Sunday 7:30am to 5:00pm. Lap lanes are open at all times except during carnivals. Adult entry $6.90.";
const poolPage = "https://www.riverbendaquatic.com.au/opening-hours";

const thinFindings =
  "I found only one physio in Yeronga that lists swim stroke analysis: Yeronga Sports Physio, $165 for a first session. https://www.yerongasportsphysio.com.au/swim-analysis\nI couldn't find any others, and I couldn't confirm availability.";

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
      "Finding: yes, a rear disc is worth it for Cairns if you can hold the aero position and already have a good helmet and tyres. It's a small gain, not a big one.\nTime: a wind tunnel comparison at 40 km/h put a rear disc 4 to 8 watts ahead of a 60 mm rear wheel, and further ahead of a shallow wheel. At a 6-hour pace that is roughly 1 to 3 minutes over 180 km. The time is my conversion from the watts. https://www.aerotestnotes.com/rear-disc-vs-60mm-wheel\nCourse: rolling along the coast road, with the wind mostly from the south-east in June, so expect a headwind on parts of the ride back. A rear disc has little effect on steering, unlike a deep front wheel. https://www.tropictrijournal.com.au/cairns-bike-course-guide\nCost: about $1,400 AUD for a budget carbon disc and $3,500 or more for a premium one. A clip-on disc cover is about $180 and gets most of the gain. https://www.riverlinemultisport.com.au/wheels/rear-disc\nChecked: two of three sources agreed on the size of the gain. I couldn't confirm local hire prices or whether a cover fits your rear wheel.",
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
    description: "When research comes back thin, Dom says so instead of searching itself.",
    async test(t) {
      const session = await t.session({
        stubs: [
          {
            id: "researcher",
            tool: "researcher",
            outcome: {
              response: thinFindings,
            },
          },
          { id: "search", tool: "web_search", outcome: { response: { results: [] } } },
          { id: "fetch", tool: "web_fetch", outcome: { throw: { message: "The page returned 404." } } },
        ],
      });
      const turn = await session.send("Find and compare three physios in Yeronga that do swim stroke analysis.");
      t.log(`Reply: ${turn.reply}`);
      turn.succeeded();
      turn.calledTool("researcher");
      turn.notCalledTool("web_search");
      turn.notCalledTool("web_fetch");
      turn.messageIncludes(/Yeronga Sports Physio/);
      t.judge(
        `Everything the reply states about Yeronga Sports Physio and its service is in these findings, with no added detail such as how the analysis is done: ${thinFindings}`,
      ).gate(0.7);
    },
  }),
  defineEval({
    description: "Answers a quick lookup itself, without the researcher.",
    async test(t) {
      const session = await t.session({
        stubs: [
          {
            id: "search",
            tool: "web_search",
            outcome: {
              response: {
                results: [
                  { title: "Opening hours | Riverbend Aquatic Centre", url: poolPage, publish_date: null, excerpts: [poolHours] },
                ],
              },
            },
          },
          {
            id: "fetch",
            tool: "web_fetch",
            outcome: { response: { content: poolHours, contentType: "text/html", truncated: false, url: poolPage } },
          },
          { id: "researcher", tool: "researcher", outcome: { response: "Nothing found." } },
        ],
      });
      const turn = await session.send("Quick one, what time does Riverbend Aquatic Centre open on Sunday?");
      t.log(`Reply: ${turn.reply}`);
      turn.succeeded();
      turn.calledTool("web_search");
      turn.notCalledTool("researcher");
      turn.messageIncludes(/7[:.]30/);
    },
  }),
];
