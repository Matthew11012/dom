import { randomInt } from "node:crypto";
import { defineTool } from "eve/tools";
import { z } from "zod";

export default defineTool({
  description:
    "Flip a fair coin: 50/50 heads or tails. Use it whenever asked to flip or toss a coin, call it once per flip, and report the result it returns.",
  inputSchema: z.object({}),
  async execute() {
    return { result: randomInt(2) === 0 ? "heads" : "tails" };
  },
});
