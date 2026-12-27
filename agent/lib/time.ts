const HOME_TIMEZONE = "Australia/Brisbane";

/** Current time for the model, such as "Wednesday 23 December 2026 at 16:05". */
export function homeTime(now = new Date()): string {
  return new Intl.DateTimeFormat("en-AU", {
    timeZone: HOME_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now);
}

/** Brisbane date as YYYY-MM-DD, some days before `now`. Brisbane has no daylight saving. */
export function homeDate(daysAgo = 0, now = new Date()): string {
  return new Date(now.getTime() - daysAgo * 86_400_000).toLocaleDateString("sv-SE", {
    timeZone: HOME_TIMEZONE,
  });
}

/** Hour of the day in Brisbane, 0 to 23. */
export function homeHour(now = new Date()): number {
  return Number(now.toLocaleTimeString("en-GB", { timeZone: HOME_TIMEZONE, hour: "2-digit" }));
}

type Timing =
  | { type: "delay"; minutes: number }
  | { type: "single"; at: string; timezone?: string }
  | { type: "cron"; cron: string; timezone?: string };

/** Throws when a reminder would fire at the wrong time: no timezone means UTC, and a past time is a slip. */
export function assertReminderTiming(timing: Timing, now = new Date()): void {
  if (timing.type === "delay") return;
  if (!timing.timezone) {
    throw new Error(`Set timezone, normally "${HOME_TIMEZONE}". Without it the time is read as UTC.`);
  }
  if (timing.type === "single") {
    // sv-SE formats as "YYYY-MM-DD HH:mm", so local times compare as strings.
    const local = now
      .toLocaleString("sv-SE", { timeZone: timing.timezone, dateStyle: "short", timeStyle: "short" })
      .replace(" ", "T");
    if (timing.at.slice(0, 16) <= local) {
      throw new Error(`${timing.at} has already passed. It is now ${local} in ${timing.timezone}.`);
    }
  }
}
