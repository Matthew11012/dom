import { inMemory } from "eve/memory/file";
import { vercelBlob } from "eve/memory/file/vercel";
import { addDebriefed, parseDebriefed } from "#lib/debrief.js";
import type { Span } from "#lib/training.js";

// Shared by the schedule and the coach's tool, so a debrief he asked for isn't sent again.
const store = process.env.VERCEL ? vercelBlob({ prefix: "dom/debriefed-sessions" }) : inMemory();
const key = "owner";

export async function readDebriefed(signal: AbortSignal): Promise<Span[]> {
  return parseDebriefed((await store.read({ key, signal }))?.content);
}

/** A failure is only logged, because the debrief itself has already worked. */
export async function markDebriefed(spans: Span[], signal: AbortSignal): Promise<void> {
  if (spans.length === 0) return;
  try {
    const current = await store.read({ key, signal });
    await store.write({
      key,
      content: JSON.stringify(addDebriefed(parseDebriefed(current?.content), spans)),
      expectedVersion: current?.version ?? null,
      signal,
    });
  } catch (error) {
    console.warn(`workout debrief: couldn't save it: ${error instanceof Error ? error.message : error}`);
  }
}
