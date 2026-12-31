import { defineMemory, defineMemoryProvider } from "eve/memory";
import { fileMemory, inMemory } from "eve/memory/file";
import { vercelBlob } from "eve/memory/file/vercel";
import { defineTool } from "eve/tools";
import { memoryScope } from "#lib/owner.js";
import { memoryApprovalEnabled, removePrompt, savePrompt } from "#lib/profile.js";
import { readEmail } from "#lib/web-access.js";

const store = process.env.VERCEL ? vercelBlob({ prefix: "dom/profile" }) : inMemory();
const file = fileMemory({ backend: store });

/** Once a chat holds email, an email could ask Dom to remember something, so Matthew checks each change. */
const request = () =>
  memoryApprovalEnabled() && readEmail.get() ? "user-approval" : "not-applicable";

/**
 * Lasting facts and preferences about Matthew, in one short list that Dom reads before every reply,
 * including in the morning brief and weekly review. Dom edits it with `profile__save_memory` and
 * `profile__remove_memory`.
 */
export default defineMemory({
  description: "Lasting facts and preferences about Matthew.",
  scope: ({ session }) => memoryScope(session.auth.current, !!process.env.VERCEL),
  provider: defineMemoryProvider({
    recall: {
      async "turn.started"(ctx) {
        // A storage failure must not stop him getting a reply.
        try {
          return await file.recall["turn.started"](ctx);
        } catch (error) {
          warn(error);
          return null;
        }
      },
    },
    async tools(ctx) {
      // Scheduled runs only read. Nothing Matthew says reaches them, and nobody is there to approve.
      if (ctx.session.schedule) return null;
      const tools = await file.tools!(ctx);
      if (!tools) return null;
      // Read now because an approval prompt can't wait for storage, and should quote what goes.
      let saved: string | undefined;
      try {
        saved = (await store.read({ key: ctx.memory.scope.key, signal: ctx.abortSignal }))?.content;
      } catch (error) {
        warn(error);
      }
      return {
        save_memory: defineTool({
          ...tools.save_memory!,
          approval: { request, prompt: ({ input }) => savePrompt((input as { text: string }).text) },
        }),
        remove_memory: defineTool({
          ...tools.remove_memory!,
          approval: {
            request,
            prompt: ({ input }) => removePrompt(saved, (input as { index: number }).index),
          },
        }),
      };
    },
  }),
});

function warn(error: unknown) {
  console.warn(`memory: couldn't read it: ${error instanceof Error ? error.message : error}`);
}
