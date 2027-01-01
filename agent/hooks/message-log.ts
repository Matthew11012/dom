import { call, delivery } from "eve/events";
import { defineHook, type HookContext } from "eve/hooks";
import { toolResultFrom } from "eve/tools";
import { type Message, saveMessage } from "#lib/messages.js";
import { ownerDb } from "#lib/owner-db.js";
import { memoryScope } from "#lib/owner.js";
import { readEmail } from "#lib/web-access.js";
import transcribeAudio from "../tools/transcribe_audio.js";

/** A slow database must not hold up a reply for longer than this. */
const TIMEOUT_MS = 3_000;

/**
 * Keeps what Matthew and Dom said, for searching past conversations. Only the words: no tool results,
 * files, emails or Garmin data. A message that can't be saved is logged and the chat carries on,
 * because an error here would fail the turn.
 */
export default defineHook({
  events: {
    async "delivery.consumed"(event, ctx) {
      const { source } = delivery(ctx.view, event.data.deliveryId) ?? {};
      // Dom's code writes the prompt of a scheduled run, so it isn't something Matthew said.
      if (!source || !("channel" in source) || source.scheduleId || source.hook) return;
      const text = event.data.parts.flatMap((part) => (part.kind === "text" ? [part.text] : [])).join("\n");
      await save(ctx, event.data.turnId, "matthew", text);
    },
    async "call.settled"(event, ctx) {
      const voiceNote = toolResultFrom(call(ctx.view, event.data.callId), transcribeAudio);
      if (voiceNote) await save(ctx, ctx.turn?.id, "matthew", voiceNote.output.transcript);
    },
    async "content.completed"(event, ctx) {
      // Narration between tool calls isn't texted to him.
      if (event.data.kind !== "text" || event.data.phase !== "reply") return;
      await save(ctx, ctx.turn?.id, "dom", String(event.data.value ?? ""));
    },
  },
});

async function save(ctx: HookContext, turnId: string | undefined, author: Message["author"], text: string) {
  if (!turnId || !text.trim() || !memoryScope(ctx.session.auth.current, !!process.env.VERCEL)) return;
  let timer: NodeJS.Timeout | undefined;
  try {
    const saving = ownerDb(ctx).then((db) =>
      saveMessage(db, {
        sessionId: ctx.session.id,
        turnId,
        position: ctx.position,
        author,
        schedule: ctx.session.schedule?.definition ?? null,
        afterEmail: readEmail.get(),
        text,
        sentAt: ctx.now,
      }),
    );
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`no answer in ${TIMEOUT_MS} ms`)), TIMEOUT_MS);
    });
    await Promise.race([saving, timeout]);
  } catch (error) {
    // The reason only: the text itself stays out of the logs.
    console.error(`message log: a message wasn't saved (${error instanceof Error ? error.message : String(error)})`);
  } finally {
    clearTimeout(timer);
  }
}
