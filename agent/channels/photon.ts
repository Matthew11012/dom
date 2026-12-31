import { connectPhotonCredentials } from "@vercel/connect/eve";
import { defaultPhotonAuth, photonIMessageChannel } from "eve/channels/photon";
import { call } from "eve/events";
import { describeCodeChange } from "#lib/builder.js";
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
  events: {
    // Runs just before eve sends the numbered approve or deny prompt.
    async "interaction.opened"(event, ctx) {
      const { request, subject, origin } = event.data;
      const { thread } = ctx.channel;
      if (!thread) return;
      // This handler replaces eve's own, which only sends sign-in links, so send those here too.
      if (request.kind === "sign-in") {
        const { signIn } = request;
        if (!signIn || signIn.waitsOn) return;
        const name = signIn.displayName ?? signIn.name;
        const parts = [`Authorization required for ${name}.`, signIn.instructions, signIn.userCode, signIn.url];
        await thread.post(parts.filter(Boolean).join("\n\n"));
        return;
      }
      if (request.kind !== "approval") return;
      // `origin` is set when a subagent asks.
      const asked = origin?.call ?? ("callId" in subject ? call(ctx.view, subject.callId) : undefined);
      const text = asked && describeCodeChange(asked.name, asked.input);
      if (text) await thread.post(text);
    },
  },
});
