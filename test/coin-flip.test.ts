import assert from "node:assert/strict";
import { test } from "node:test";
import coinFlip from "../agent/tools/coin_flip.ts";

test("a coin flip lands on heads or tails, and both come up", async () => {
  const results = new Set<string>();
  for (let flip = 0; flip < 200; flip++) {
    const { result } = (await coinFlip.execute!({}, {} as never)) as { result: string };
    results.add(result);
  }
  assert.deepEqual([...results].sort(), ["heads", "tails"]);
});
