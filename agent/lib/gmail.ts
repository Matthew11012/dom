import { connect } from "@vercel/connect/eve";

/**
 * Read-only Gmail sign-in, shared by every channel. The fixed subject means one Google
 * grant for the owner, so callers must pass `ownerScope` before they ask for a token.
 */
export const gmailAuth = connect({
  connector: "google/dom-gmail",
  // Without this, Connect requests the connector's default scopes.
  tokenParams: { scopes: ["https://www.googleapis.com/auth/gmail.readonly"] },
  createSubject: () => ({ type: "user" as const, id: "owner", issuer: "dom" }),
  displayName: "Gmail",
});
