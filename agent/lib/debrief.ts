import type { Span } from "./training.js";

/** Every 30 minutes from 7am to 7pm Brisbane time. One cron line can't end exactly on the hour. */
export const DEBRIEF_CRONS = ["*/30 7-18 * * *", "0 19 * * *"];
/** The schedule's name, which eve takes from its file in agent/schedules/. */
export const DEBRIEF_SCHEDULE = "workout-debrief";

/** What Dom is asked to do once new sessions reach Garmin. */
export function debriefPrompt(ids: string[]): string {
  return `This is the automatic workout debrief Matthew turned on. Garmin has new training from him, as activity ${ids.join(", ")}.

Ask the coach, in one request, to debrief exactly ${ids.length === 1 ? "that activity id" : "those activity ids"}. Then text him one debrief:
- First, what he did and how it compared with his similar recent sessions, with the one or two numbers that show it.
- Then one thing to change next time, or to keep doing if it went well.
Keep it under 70 words, in short plain lines. If there are several sessions, cover them in the same text. Leave out anything missing rather than guessing. If Garmin failed, say why and skip the rest. Don't ask a question, set reminders or change anything.`;
}

const KEEP_MS = 3 * 86_400_000;

/** The sessions already covered, from storage. Unreadable data counts as none. */
export function parseDebriefed(saved: string | undefined): Span[] {
  try {
    const spans: unknown = JSON.parse(saved ?? "[]");
    return Array.isArray(spans) ? spans : [];
  } catch {
    return [];
  }
}

/** Adds sessions to the covered ones, and drops those too old to come up again. */
export function addDebriefed(known: Span[], added: Span[], now = Date.now()): Span[] {
  return [...known, ...added].filter(([, end]) => now - end < KEEP_MS);
}
