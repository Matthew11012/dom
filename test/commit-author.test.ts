import assert from "node:assert/strict";
import { test } from "node:test";
import { withAuthor } from "../agent/lib/commit-author.ts";

const url = "https://api.github.com/repos/Matthew11012/dom/git/commits";
const init = { method: "POST", body: JSON.stringify({ message: "m", tree: "t", parents: ["p"] }) };

test("Dom's commits name Matthew as author and keep the rest", () => {
  const body = JSON.parse(String(withAuthor(url, init)?.body));
  assert.equal(body.author.email, "85434657+Matthew11012@users.noreply.github.com");
  assert.deepEqual([body.message, body.tree, body.parents], ["m", "t", ["p"]]);
});

test("every other request is untouched", () => {
  assert.equal(withAuthor(`${url}/abc`, init), init);
  assert.equal(withAuthor("https://api.github.com/repos/other/repo/git/commits", init), init);
  const read = { method: "GET" };
  assert.equal(withAuthor(url, read), read);
  assert.equal(withAuthor(url, undefined), undefined);
});
