import assert from "node:assert/strict";
import { test } from "node:test";
import { BUILDER, codeChangeApproval, describeCodeChange } from "../agent/lib/builder.ts";

test("starting the builder and publishing both need approval", () => {
  assert.equal(codeChangeApproval(BUILDER, false), "user-approval");
  assert.equal(codeChangeApproval("publish", false), "user-approval");
  assert.equal(codeChangeApproval("web_search", false), undefined);
});

test("scheduled runs can't change the code", () => {
  assert.deepEqual(codeChangeApproval(BUILDER, true), {
    type: "denied",
    reason: "Scheduled runs can't change Dom's code.",
  });
});

test("Matthew sees the whole request, title and summary before he approves", () => {
  assert.match(describeCodeChange(BUILDER, { message: "Log swims" }) ?? "", /Log swims/);
  const publish = describeCodeChange("publish", { title: "Add swims", summary: "New tool" }) ?? "";
  assert.match(publish, /public/);
  assert.match(publish, /Add swims/);
  assert.match(publish, /New tool/);
  assert.match(describeCodeChange("publish", undefined) ?? "", /missing/);
  assert.equal(describeCodeChange("web_fetch", { url: "https://a.b" }), null);
});
