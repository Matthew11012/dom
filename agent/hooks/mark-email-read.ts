import { call } from "eve/events";
import { defineHook } from "eve/hooks";
import { readEmail } from "#lib/taint.js";

export default defineHook({
  events: {
    "call.started"(event, ctx) {
      if (call(ctx.view, event.data.callId)?.name === "ask_inbox") readEmail.update(() => true);
    },
  },
});
