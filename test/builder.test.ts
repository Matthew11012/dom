import assert from "node:assert/strict";
import { test } from "node:test";
import { BUILDER, codeChangeApproval } from "../agent/lib/builder.ts";

const request = { message: "Add a coin flip tool, 50/50\n\nRead AGENTS.md first. Run `npm ci`." };

test("only starting the builder needs approval", () => {
  assert.equal(codeChangeApproval(BUILDER, request, false), "user-approval");
  assert.equal(codeChangeApproval("publish", { title: "Add a coin flip tool" }, false), undefined);
  assert.equal(codeChangeApproval("web_search", {}, false), undefined);
});

test("scheduled runs can't change the code", () => {
  for (const tool of [BUILDER, "publish"]) {
    assert.deepEqual(codeChangeApproval(tool, request, true), {
      type: "denied",
      reason: "Scheduled runs can't change Dom's code.",
    });
  }
});

test("a request without a short first line goes back to Dom, not to Matthew", () => {
  const long = `Add a tool ${"that does a lot ".repeat(10)}`;
  for (const message of [undefined, "", long, "Add a coin flip tool. Read AGENTS.md first.", "Add a tool."]) {
    const result = codeChangeApproval(BUILDER, { message }, false);
    assert.equal(typeof result === "object" && result.type, "denied", String(message));
  }
  assert.equal(typeof codeChangeApproval(BUILDER, undefined, false), "object");
});
