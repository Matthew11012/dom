import { connect } from "@vercel/connect/eve";
import type { ToolContext } from "eve/tools";
import { ownerScope } from "#lib/owner.js";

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

/** GET from the Gmail API as the owner. `path` must be built from validated values. */
export async function gmailGet<T>(
  ctx: ToolContext,
  path: string,
  params: Record<string, string | string[]> = {},
): Promise<T> {
  if (!ownerScope(ctx.session.auth.current?.subject)) {
    throw new Error("Gmail can only be read from Matthew's own chat.");
  }
  const url = new URL(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`);
  for (const [key, value] of Object.entries(params)) {
    for (const item of [value].flat()) url.searchParams.append(key, item);
  }
  const { token } = await ctx.getToken(gmailAuth);
  const response = await fetch(url, {
    headers: { authorization: `Bearer ${token}` },
    signal: ctx.abortSignal,
  });
  if (response.status === 401) ctx.requireAuth(gmailAuth);
  if (!response.ok) throw new Error(`Gmail returned ${response.status}.`);
  return (await response.json()) as T;
}
