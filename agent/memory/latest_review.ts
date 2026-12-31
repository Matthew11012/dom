import { defineMemory, defineMemoryProvider } from "eve/memory";
import { inMemory } from "eve/memory/file";
import { vercelBlob } from "eve/memory/file/vercel";
import { ownerScope } from "#lib/owner.js";
import { REVIEW_SCHEDULE, reviewContext, type SavedReview } from "#lib/weekly-review.js";

const store = process.env.VERCEL ? vercelBlob({ prefix: "dom/weekly-review" }) : inMemory();

/**
 * Keeps the latest weekly review, so his chat knows what it said when he replies. The review runs in
 * its own session, which his chat can't see. A storage failure is only logged: it must never stop a
 * reply or the review itself.
 */
export default defineMemory({
  scope: ({ session }) => ownerScope(session.auth.current?.subject),
  provider: defineMemoryProvider({
    recall: {
      async "turn.started"(ctx) {
        // A scheduled run writes its own text and shouldn't reuse old numbers.
        if (ctx.session.schedule) return null;
        try {
          const saved = await store.read({ key: ctx.memory.scope.key, signal: ctx.abortSignal });
          const content = reviewContext(saved?.content);
          return content ? { messages: [{ id: "latest", content }] } : null;
        } catch (error) {
          warn("read", error);
          return null;
        }
      },
    },
    capture: {
      async "turn.completed"(ctx) {
        if (ctx.session.schedule?.definition !== REVIEW_SCHEDULE) return;
        const text = lastReply(ctx.messages);
        if (!text) return;
        const key = ctx.memory.scope.key;
        const review: SavedReview = { sentAt: new Date().toISOString(), text };
        try {
          const current = await store.read({ key, signal: ctx.abortSignal });
          await store.write({
            key,
            content: JSON.stringify(review),
            expectedVersion: current?.version ?? null,
            signal: ctx.abortSignal,
          });
        } catch (error) {
          warn("save", error);
        }
      },
    },
  }),
});

type Messages = Parameters<
  NonNullable<NonNullable<Parameters<typeof defineMemoryProvider>[0]["capture"]>["turn.completed"]>
>[0]["messages"];

function lastReply(messages: Messages): string {
  const content = messages.findLast((message) => message.role === "assistant")?.content ?? "";
  if (typeof content === "string") return content;
  return content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("\n");
}

function warn(action: string, error: unknown) {
  console.warn(`weekly review: couldn't ${action} it: ${error instanceof Error ? error.message : error}`);
}
