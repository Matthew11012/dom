import { connectPhotonCredentials } from "@vercel/connect/eve";
import { defaultPhotonAuth, photonIMessageChannel } from "eve/channels/photon";
import { isOwner } from "#lib/owner.js";
import { homeTime } from "#lib/time.js";

export default photonIMessageChannel({
  credentials: connectPhotonCredentials("photon/dom"),
  // Commands come only from the owner's number. Repeat this check in onTapback if it is added.
  onMessage(_ctx, message) {
    if (!isOwner(message.author.userId)) {
      console.warn(
        `photon: ignored sender ending ${message.author.userId.slice(-3)} (DOM_OWNER_PHONE ${process.env.DOM_OWNER_PHONE ? "set" : "missing"})`,
      );
      return null;
    }
    return {
      auth: defaultPhotonAuth(message),
      // The model has no clock of its own.
      context: [`Message received ${homeTime()}, Brisbane time.`],
    };
  },
});
