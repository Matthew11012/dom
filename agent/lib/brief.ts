import type { SleepSummaries } from "./training.js";

/** One run a day. It waits for his sleep data, so this is when the checks start, not when the brief is sent. */
export const BRIEF_CRON = "0 4 * * *";
const CHECK_UNTIL_HOUR = 9;

/** True once Garmin has last night's finished sleep, which it gets when the watch syncs after he wakes. */
export function hasLastNight(sleep: SleepSummaries | null, today: string): boolean {
  return !!sleep?.some(
    (night) =>
      night.calendarDate === today && !!night.sleepTimeSeconds && night.sleepWindowConfirmed !== false,
  );
}

/** From 9am Brisbane time the brief goes out even without last night's sleep. */
export function pastDeadline(brisbaneHour: number): boolean {
  return brisbaneHour >= CHECK_UNTIL_HOUR;
}

/**
 * Whether a session gets the tool that waits for sleep data. In iMessage only the brief's own run does,
 * so a wait never holds up his chat or a reminder. Other channels are only for development and evals.
 */
export function offersWait(isIMessage: boolean, schedule: string | undefined): boolean {
  return !isIMessage || schedule === "brief";
}

/** What Dom is asked to do each morning. It has no time in it, because it is written before he wakes. */
export const BRIEF_PROMPT = `This is the automatic morning brief Matthew turned on. He is probably still asleep, so write nothing yet.

First call wait_for_sleep on its own. It returns once Garmin has last night's sleep, or at 9am without it. If \`gotSleep\` is false, say in a few words that last night's sleep is missing and go by the rest.

Then ask the coach, in one request, how he recovered last night against his recent days, what he did yesterday, his week so far, and how hard to go today. Get today's Brisbane weather too, and call list_items with \`dueBy\` set to today's date from \`now\`. Then text him one brief:
- Start with how hard to go today and the main reason.
- Then sleep and HRV, yesterday's session, and his week so far.
- Then the best time to train outside, given rain, wind and heat.
- End with one line on what is due today or overdue from his lists. Leave the line out if nothing is, and name at most three, with how many more there are.
Keep it under 110 words, in short plain lines. Leave out anything missing rather than guessing, but if Garmin or his lists failed, say so. Don't ask a question, set reminders or change anything.`;
