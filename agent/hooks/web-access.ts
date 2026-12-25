import { call, delivery } from "eve/events";
import { defineHook } from "eve/hooks";
import { findUrls } from "#lib/links.js";
import { isOwner } from "#lib/owner.js";
import { readEmail, sentLinks } from "#lib/web-access.js";

const MAX_LINKS = 200;

export default defineHook({
  events: {
    "call.started"(event, ctx) {
      if (call(ctx.view, event.data.callId)?.name === "ask_inbox") readEmail.update(() => true);
    },
    "delivery.consumed"(event, ctx) {
      const { source } = delivery(ctx.view, event.data.deliveryId) ?? {};
      // Dom writes the text of a reminder, so a link in one is not a link Matthew sent.
      if (!source || !("channel" in source) || source.scheduleId || source.hook) return;
      if (!isOwner(ctx.session.auth.current?.subject ?? "")) return;
      const links = event.data.parts.flatMap((part) =>
        part.kind === "text" ? findUrls(part.text) : [],
      );
      if (links.length > 0) {
        sentLinks.update((known) => [...new Set([...known, ...links])].slice(-MAX_LINKS));
      }
    },
  },
});
