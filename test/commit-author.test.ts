import assert from "node:assert/strict";
import { test } from "node:test";
import { nameCommit, withAuthor, withoutFooter } from "../agent/lib/commit-author.ts";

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

const repo = "https://api.github.com/repos/Matthew11012/dom";
const open = (head: string) => ({ method: "POST", body: JSON.stringify({ title: "Add a coin flip tool", head }) });

/** A GitHub that holds one commit, and records what is written to it. */
function fakeGitHub(status = 200) {
  const writes: { path: string; method: string; body: Record<string, unknown> }[] = [];
  const send = async (url: unknown, init?: RequestInit) => {
    const path = String(url).slice(repo.length);
    if (init?.method !== "GET") writes.push({ path, method: init!.method!, body: JSON.parse(String(init!.body)) });
    const commit = { sha: "new", object: { sha: "old" }, message: "eve", tree: { sha: "t" }, parents: [{ sha: "p" }] };
    return new Response(JSON.stringify(commit), { status });
  };
  return { send: send as typeof fetch, writes };
}

test("the commit takes the pull request's title and keeps its files", async () => {
  const { send, writes } = fakeGitHub();
  await nameCommit(send, `${repo}/pulls`, open("eve-self-modification/a/b"));
  assert.equal(writes.length, 2);
  const { author, ...commit } = writes[0]!.body;
  assert.deepEqual(commit, { message: "Add a coin flip tool", tree: "t", parents: ["p"] });
  assert.match(JSON.stringify(author), /Matthew11012/);
  assert.deepEqual(writes[1], {
    path: "/git/refs/heads/eve-self-modification/a/b",
    method: "PATCH",
    body: { sha: "new", force: true },
  });
});

test("only the builder's own branches are renamed, and a failure doesn't stop the pull request", async () => {
  const { send, writes } = fakeGitHub();
  await nameCommit(send, `${repo}/pulls`, open("main"));
  await nameCommit(send, `${repo}/git/refs`, open("eve-self-modification/a/b"));
  assert.equal(writes.length, 0);
  await nameCommit(fakeGitHub(500).send, `${repo}/pulls`, open("eve-self-modification/a/b"));
});

test("eve's footer is removed from the pull request and nothing else", () => {
  const post = (body: string) => ({ method: "POST", body: JSON.stringify({ title: "t", head: "h", body }) });
  const footer = "\n\n---\n\nThis is a draft proposal. Merge and deployment have not occurred.\n\n## Changed files\n- `a.ts`";
  const sent = withoutFooter(`${repo}/pulls`, post(`## Summary\n\n---\n\nText${footer}`));
  assert.deepEqual(JSON.parse(String(sent?.body)), { title: "t", head: "h", body: "## Summary\n\n---\n\nText" });
  const plain = post("## Summary");
  assert.equal(withoutFooter(`${repo}/pulls`, plain), plain);
});
