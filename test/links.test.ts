import assert from "node:assert/strict";
import { test } from "node:test";
import { findUrls, normalizeUrl } from "../agent/lib/links.ts";

test("finds the links in a message", () => {
  assert.deepEqual(findUrls("check https://a.com/x?y=1, and (http://b.org/p)."), [
    "https://a.com/x?y=1",
    "https://b.org/p",
  ]);
  assert.deepEqual(findUrls("what does ironman.com/cairns say?"), ["https://ironman.com/cairns"]);
  assert.deepEqual(findUrls("Look at Example.com."), ["https://example.com/"]);
  assert.deepEqual(findUrls("https://en.wikipedia.org/wiki/Ironman_(triathlon)"), [
    "https://en.wikipedia.org/wiki/Ironman_(triathlon)",
  ]);
  assert.deepEqual(findUrls("email me@example.com at 6.30am, v1.2"), []);
});

test("a link with anything added no longer matches", () => {
  const [sent] = findUrls("open https://a.com/x");
  assert.equal(normalizeUrl("https://a.com/x#top"), sent);
  for (const changed of [
    "https://a.com/x?q=secret",
    "https://a.com/x/secret",
    "https://secret.a.com/x",
    "https://secret@a.com/x",
    "https://a.com:444/x",
  ]) {
    assert.notEqual(normalizeUrl(changed), sent, changed);
  }
});
