import assert from "node:assert/strict";
import { test } from "node:test";
import { memoryScope } from "../agent/lib/owner.ts";
import { memoryApprovalEnabled, removePrompt, savedEntry } from "../agent/lib/profile.ts";

const document = "<!-- eve-memory-file-v1 lastAllocatedIndex=11 -->\n1: Prefers morning swims.\n11: Keep replies short.\n";

test("finds one saved entry by its exact number", () => {
  assert.equal(savedEntry(document, 1), "Prefers morning swims.");
  assert.equal(savedEntry(document, 11), "Keep replies short.");
  assert.equal(savedEntry(document, 2), null);
  assert.equal(savedEntry(undefined, 1), null);
});

test("the forget prompt quotes what goes", () => {
  assert.equal(removePrompt(document, 1), 'Forget this? "Prefers morning swims."');
  assert.equal(removePrompt(undefined, 4), "Forget saved memory number 4?");
});

test("only Matthew has a memory when deployed", () => {
  process.env.DOM_OWNER_PHONE = "+61400000000";
  const local = { authenticator: "local-dev" };
  assert.equal(memoryScope({ authenticator: "photon", subject: "+61400000000" }, true), "owner");
  assert.equal(memoryScope({ authenticator: "photon", subject: "+61400000001" }, true), null);
  assert.equal(memoryScope(local, true), null);
  assert.equal(memoryScope(local, false), "owner");
  assert.equal(memoryScope(null, false), null);
  delete process.env.DOM_OWNER_PHONE;
});

test("only the exact word off turns the memory approval off", () => {
  delete process.env.DOM_MEMORY_APPROVAL;
  assert.equal(memoryApprovalEnabled(), true);
  process.env.DOM_MEMORY_APPROVAL = "false";
  assert.equal(memoryApprovalEnabled(), true);
  process.env.DOM_MEMORY_APPROVAL = " OFF ";
  assert.equal(memoryApprovalEnabled(), false);
  delete process.env.DOM_MEMORY_APPROVAL;
});
