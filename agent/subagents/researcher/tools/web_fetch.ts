import { defineState } from "eve/context";
import { defineTool } from "eve/tools";
import { webFetch } from "eve/tools/web_fetch";

const MAX_PAGES = 10;

/** Pages opened for the current request. A follow-up is a new turn, so it starts again from zero. */
const opened = defineState("dom.research-pages", () => ({ turn: "", pages: 0 }));

export default defineTool({
  ...webFetch,
  execute(input, ctx) {
    const turn = ctx.session.turn.id;
    const last = opened.get();
    const pages = last.turn === turn ? last.pages : 0;
    if (pages >= MAX_PAGES) {
      throw new Error(`The limit of ${MAX_PAGES} pages is reached. Answer from what you have.`);
    }
    opened.update(() => ({ turn, pages: pages + 1 }));
    return webFetch.execute(input, ctx);
  },
});
