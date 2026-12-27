import { defineWorkflowTool, type WorkflowStepToolContext } from "eve/tools";
import { sleep } from "eve/workflow";
import { z } from "zod";
import { hasLastNight, pastDeadline } from "#lib/brief.js";
import { garminGet } from "#lib/garmin.js";
import { homeDate, homeHour, homeTime } from "#lib/time.js";
import type { SleepSummaries } from "#lib/training.js";

export default defineWorkflowTool({
  description:
    "Only for the automatic morning brief. Waits until Garmin has last night's sleep, checking every 10 minutes until 9am. For any other question about sleep, ask the coach.",
  inputSchema: z.object({}),
  async execute(_input, ctx) {
    "use workflow";
    for (;;) {
      const { gotSleep, late, now } = await checkGarmin(ctx);
      // Never hold up his own chat, where nobody expects a wait.
      if (gotSleep || late || !ctx.session.schedule) return { gotSleep, now };
      await sleep("10m");
    }
  },
});

async function checkGarmin(ctx: WorkflowStepToolContext) {
  "use step";
  return { gotSleep: await lastNightIsIn(ctx), late: pastDeadline(homeHour()), now: homeTime() };
}

async function lastNightIsIn(ctx: WorkflowStepToolContext): Promise<boolean> {
  const today = homeDate();
  try {
    const nights = await garminGet<SleepSummaries>(
      ctx,
      "/sleep-service/sleep/dailySleepSummariesByDate",
      { startDate: today, endDate: today },
    );
    return hasLastNight(nights, today);
  } catch (error) {
    // The next check tries again. If Garmin is still failing at 9am, the coach reports why.
    console.warn(`morning brief: ${error instanceof Error ? error.message : error}`);
    return false;
  }
}
