import { ownerScope } from "#lib/owner.js";

const BASE_URL = "https://personal.connectapi.garmin.com";
const HOUR = 3_600_000;

/** Who is asking. A tool's `ctx` fits, and a schedule can build one from its `auth`. */
export interface GarminCaller {
  session: { auth: { current: { subject?: string } | null } };
  abortSignal: AbortSignal;
}

// ponytail: cached per server instance, so each cold start exchanges the key again. Move it to
// shared storage if Garmin rate-limits the exchange.
let cached: { token: string; expiresAt: number } | null = null;

/** GET from Garmin's Personal API as the owner. Null means Garmin has no data for the request. */
export async function garminGet<T>(
  ctx: GarminCaller,
  path: string,
  params: Record<string, string> = {},
): Promise<T | null> {
  if (!ownerScope(ctx.session.auth.current?.subject)) {
    throw new Error("Garmin can only be read from Matthew's own chat.");
  }
  const url = `${BASE_URL}${path}?${new URLSearchParams(params)}`;
  const get = async () =>
    fetch(url, {
      headers: { accept: "application/json", authorization: `Bearer ${await accessToken(ctx)}` },
      signal: ctx.abortSignal,
    });

  let response = await get();
  if (response.status === 401) {
    // A token can stop working early, so try once with a new one.
    cached = null;
    response = await get();
  }
  if (response.status === 429) {
    throw new Error("Garmin is limiting requests right now. Try again in a few minutes.");
  }
  if (!response.ok) throw new Error(`Garmin returned ${response.status}.`);
  const body = await response.text();
  return body ? (JSON.parse(body) as T) : null;
}

/** Swaps the API key for a token that lasts up to 24 hours. Garmin has no refresh tokens. */
async function accessToken(ctx: GarminCaller): Promise<string> {
  if (cached && cached.expiresAt - Date.now() > HOUR) return cached.token;
  const key = process.env.GARMIN_PERSONAL_API_KEY?.trim();
  if (!key) throw new Error("Garmin isn't connected yet: GARMIN_PERSONAL_API_KEY is not set.");

  const response = await fetch(
    `${BASE_URL}/personalapitoken-service/personal-api/personal-api-key/token`,
    { method: "POST", headers: { authorization: `ApiKey ${key}` }, signal: ctx.abortSignal },
  );
  if (response.status === 401 || response.status === 403) {
    throw new Error(
      "Garmin rejected the API key, so it has probably expired. Matthew needs to create a new one in Garmin Connect and update GARMIN_PERSONAL_API_KEY.",
    );
  }
  if (!response.ok) throw new Error(`Garmin sign-in returned ${response.status}.`);
  const token = (await response.text()).trim();
  cached = { token, expiresAt: expiryOf(token) };
  return token;
}

/** Reads `exp` from the token. An unreadable one is used once and not reused. */
function expiryOf(token: string): number {
  try {
    const claims = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString());
    return Number(claims.exp) * 1000 || 0;
  } catch {
    return 0;
  }
}
