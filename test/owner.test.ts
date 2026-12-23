import assert from "node:assert/strict";
import { test } from "node:test";
import { isOwner, ownerScope } from "../agent/lib/owner.ts";

test("only the configured number is the owner", () => {
  delete process.env.DOM_OWNER_PHONE;
  assert.equal(isOwner("+61400000000"), false);
  assert.equal(isOwner(""), false);
  process.env.DOM_OWNER_PHONE = "";
  assert.equal(isOwner(""), false);
  process.env.DOM_OWNER_PHONE = "+61400000000";
  assert.equal(isOwner("+61400000000"), true);
  assert.equal(isOwner("+61400000001"), false);
  assert.equal(isOwner("+614000000001"), false);
});

test("only the owner reaches the shared scope", () => {
  process.env.DOM_OWNER_PHONE = "+61400000000";
  assert.equal(ownerScope("+61400000000"), "owner");
  assert.equal(ownerScope("+61400000001"), null);
  assert.equal(ownerScope(undefined), null);
  delete process.env.DOM_OWNER_PHONE;
  assert.equal(ownerScope(undefined), null);
});
