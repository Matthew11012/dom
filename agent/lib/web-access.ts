import { defineState } from "eve/context";
import { normalizeUrl } from "#lib/links.js";

/** True once this chat holds email, which may carry someone else's instructions. */
export const readEmail = defineState("dom.read-email", () => false);

/** Addresses Matthew sent in this chat, normalized. */
export const sentLinks = defineState<string[]>("dom.sent-links", () => []);

/** On unless DOM_WEB_APPROVAL is exactly "off", so a missing or mistyped value stays safe. */
function approvalEnabled(): boolean {
  return process.env.DOM_WEB_APPROVAL?.trim().toLowerCase() !== "off";
}

/**
 * A fetched address can carry private data out, so after reading email Matthew approves each one.
 * An exact address he sent himself is fine: nothing could have been added to it.
 */
export function fetchNeedsApproval(url: unknown): boolean {
  if (!approvalEnabled() || !readEmail.get()) return false;
  const normalized = typeof url === "string" ? normalizeUrl(url) : null;
  return normalized === null || !sentLinks.get().includes(normalized);
}
