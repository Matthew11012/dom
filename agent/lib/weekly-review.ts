/** Sunday at 6pm Brisbane time, before an early Monday ride. */
export const REVIEW_CRON = "0 18 * * 0";
/** The schedule's name, which eve takes from its file in agent/schedules/. */
export const REVIEW_SCHEDULE = "weekly-review";

const KEEP_DAYS = 7;

/** What Dom is asked to do each Sunday. It has no date in it, because it is fixed when sent. */
export const REVIEW_PROMPT = `This is the automatic weekly training review Matthew turned on.

Ask the coach, in one request, for a review of the week ending today and up to three priorities for next week. Then text him one review, in this order:
- One sentence on how the week went. Don't guess why it was light or heavy.
- Load: this week's Garmin load against the average of the previous three weeks, then hours and where they came from.
- Highlight: the session the coach names, and why it stood out.
- Weeks to Cairns, and any of swim, bike or run he is neglecting, with the days since the last one, not a date.
- Recovery: average sleep, HRV against his normal range, and resting heart rate.
- Next week: up to three numbered priorities, not a day-by-day plan.
- Last, one short question about what he already has planned for next week, such as a big ride.

Keep it under 110 words, in short plain lines with a blank line between parts. Add no notes about the data or which dates it covers. State a missed sport as a fact, without guilt. Leave out anything missing rather than guessing, but say if a session has no load. If Garmin failed, say why and skip the rest. Don't set reminders or change anything.`;

export interface SavedReview {
  /** ISO time it was sent. */
  sentAt: string;
  text: string;
}

/** The saved review as context for his chat, or null once it is a week old or unreadable. */
export function reviewContext(saved: string | undefined, now = new Date()): string | null {
  if (!saved) return null;
  let review: SavedReview;
  try {
    review = JSON.parse(saved);
  } catch {
    return null;
  }
  const age = now.getTime() - Date.parse(review.sentAt);
  if (!review.text || !(age < KEEP_DAYS * 86_400_000)) return null;
  return `The weekly training review you texted Matthew at ${review.sentAt} (UTC):\n\n${review.text}`;
}
