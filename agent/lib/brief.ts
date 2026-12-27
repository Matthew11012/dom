import type { SleepSummaries } from "./training.js";

/** Every 15 minutes from 4:00 to 10:45. The Vercel Hobby plan allows no closer checks. */
export const BRIEF_CRON = "*/15 4-10 * * *";
/** From this hour the brief goes out even without last night's sleep. */
const LATEST_HOUR = 10;

/** True once Garmin has last night's finished sleep, which it gets when the watch syncs after he wakes. */
export function hasLastNight(sleep: SleepSummaries | null, today: string): boolean {
  return !!sleep?.some(
    (night) =>
      night.calendarDate === today && !!night.sleepTimeSeconds && night.sleepWindowConfirmed !== false,
  );
}

export function isLatest(brisbaneHour: number): boolean {
  return brisbaneHour >= LATEST_HOUR;
}

/** What Dom is asked to do when the brief is due. */
export function briefPrompt(now: string, gotSleep: boolean): string {
  const recovery = gotSleep
    ? "Garmin has last night's sleep."
    : "Garmin still has no sleep for last night, so say that in a few words and go by the rest.";
  return `This is the automatic morning brief Matthew turned on. It is ${now}, Brisbane time. ${recovery}

Ask the coach, in one request, how he recovered last night against his recent days, what he did yesterday, his week so far, and how hard to go today. Get today's Brisbane weather too. Then text him one brief:
- Start with how hard to go today and the main reason.
- Then sleep and HRV, yesterday's session, and his week so far.
- End with the best time to train outside, given rain, wind and heat.
Keep it under 90 words, in short plain lines. Leave out anything missing rather than guessing, but if Garmin failed, say why. Don't ask a question, set reminders or change anything.`;
}
