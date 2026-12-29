import { isChannel } from "eve/channels";
import { defineDynamic, defineWorkflowTool, type WorkflowStepToolContext } from "eve/tools";
import { sleep } from "eve/workflow";
import { z } from "zod";
import photon from "../channels/photon.js";
import { hasLastNight, offersWait, pastDeadline } from "#lib/brief.js";
import { garminGet } from "#lib/garmin.js";
import { homeDate, homeHour, homeTime } from "#lib/time.js";
import type { SleepSummaries } from "#lib/training.js";

const waitForSleep = defineWorkflowTool({
  description:
    "Only for the automatic morning brief. Waits until Garmin has last night's sleep, checking every 10 minutes until 9am. For any other question about sleep, ask the coach.",
  inputSchema: z.object({}),
  async execute(_input, ctx) {
    "use workflow";
    for (;;) {
      const { gotSleep, late, now } = await checkGarmin(ctx);
      if (gotSleep || late) return { gotSleep, now };
      await sleep("10m");
    }
  },
});

// The check for a scheduled run has to happen here. Inside a workflow tool, eve 1.21.0 leaves
// `ctx.session.schedule` undefined even in a scheduled run.
export default defineDynamic((ctx) =>
  offersWait(isChannel(ctx.channel, photon), ctx.session.schedule?.definition) ? waitForSleep : null,
);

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
