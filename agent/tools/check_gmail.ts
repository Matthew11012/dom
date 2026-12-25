import { defineTool } from "eve/tools";
import { z } from "zod";
import { gmailAuth } from "#lib/gmail.js";
import { ownerScope } from "#lib/owner.js";
import { homeTime } from "#lib/time.js";

// Tests whether the Google sign-in outlives its one-hour access token. Replace it once Gmail search exists.
export default defineTool({
  description:
    "Check that Matthew's Gmail sign-in works. Returns the connected address and when the current token expires. It cannot read or search email. Use only when he asks to check or connect Gmail, and call it again each time he asks.",
  inputSchema: z.object({}),
  outputSchema: z.object({ emailAddress: z.string(), tokenExpires: z.string() }),
  async execute(_input, ctx) {
    if (!ownerScope(ctx.session.auth.current?.subject)) {
      throw new Error("Gmail can only be checked from Matthew's own chat.");
    }

    const { token, expiresAt } = await ctx.getToken(gmailAuth);
    const response = await fetch(
      "https://gmail.googleapis.com/gmail/v1/users/me/profile?fields=emailAddress",
      { headers: { authorization: `Bearer ${token}` }, signal: ctx.abortSignal },
    );
    const tokenExpires = expiresAt ? homeTime(new Date(expiresAt)) : "unknown";
    console.info(`gmail check: status ${response.status}, token expires ${tokenExpires}`);

    if (response.status === 401) ctx.requireAuth(gmailAuth);
    if (!response.ok) {
      throw new Error(`Gmail returned ${response.status}: ${(await response.text()).slice(0, 300)}`);
    }
    const { emailAddress } = (await response.json()) as { emailAddress: string };
    return { emailAddress, tokenExpires };
  },
});
