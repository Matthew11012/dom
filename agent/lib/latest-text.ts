import { defineMemoryProvider } from "eve/memory";
import { inMemory } from "eve/memory/file";
import { vercelBlob } from "eve/memory/file/vercel";
import { savedTextContext, toSavedText } from "#lib/saved-text.js";

/**
 * Keeps the latest text from one schedule, so his chat knows what it said when he replies. Each run
 * has its own session, which his chat can't see. A storage failure is only logged: it must never stop
 * a reply or the run itself.
 */
export function latestText(options: {
  schedule: string;
  /** What to call it, such as "weekly training review". */
  name: string;
  keepDays: number;
  /** Where it is kept in the private Blob store. */
  prefix: string;
}) {
  const { schedule, name, keepDays, prefix } = options;
  const store = process.env.VERCEL ? vercelBlob({ prefix }) : inMemory();
  return defineMemoryProvider({
    recall: {
      async "turn.started"(ctx) {
        // A scheduled run writes its own text and shouldn't reuse old numbers.
        if (ctx.session.schedule) return null;
        try {
          const saved = await store.read({ key: ctx.memory.scope.key, signal: ctx.abortSignal });
          const content = savedTextContext(saved?.content, name, keepDays);
          return content ? { messages: [{ id: "latest", content }] } : null;
        } catch (error) {
          warn(name, "read", error);
          return null;
        }
      },
    },
    capture: {
      async "turn.completed"(ctx) {
        if (ctx.session.schedule?.definition !== schedule) return;
        const text = lastReply(ctx.messages);
        if (!text) return;
        const key = ctx.memory.scope.key;
        try {
          const current = await store.read({ key, signal: ctx.abortSignal });
          await store.write({
            key,
            content: toSavedText(text),
            expectedVersion: current?.version ?? null,
            signal: ctx.abortSignal,
          });
        } catch (error) {
          warn(name, "save", error);
        }
      },
    },
  });
}

type Messages = Parameters<
  NonNullable<NonNullable<Parameters<typeof defineMemoryProvider>[0]["capture"]>["turn.completed"]>
>[0]["messages"];

function lastReply(messages: Messages): string {
  const content = messages.findLast((message) => message.role === "assistant")?.content ?? "";
  if (typeof content === "string") return content;
  return content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("\n");
}

function warn(name: string, action: string, error: unknown) {
  console.warn(`${name}: couldn't ${action} it: ${error instanceof Error ? error.message : error}`);
}
