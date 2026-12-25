import { eveChannel, type EveAuthFn } from "eve/channels/eve";
import { localDev, placeholderAuth, vercelOidc } from "eve/channels/auth";

const local = localDev();

/** Evals replace Gmail with fake emails, which eve allows only for callers granted it here. */
const localWithStubs: EveAuthFn = async (request) => {
  const caller = await local(request);
  return caller ? { ...caller, allowToolStubs: true } : null;
};

export default eveChannel({
  auth: [
    // Lets the eve TUI and your Vercel deployments reach the deployed agent.
    vercelOidc(),
    // Open on localhost for `eve dev` and the REPL; ignored in production.
    localWithStubs,
    // This placeholder will not allow browser requests in production.
    // Replace it with your app's auth provider, like Auth.js or Clerk,
    // or use none() for a public demo.
    placeholderAuth(),
  ],
  // Lets this project's own Vercel login manage Dom's iMessage chats, such as ending one.
  sessionAccess: (caller, { channelAddress }) =>
    caller.principalType === "service" && channelAddress?.channel === "photon",
});
