import { defineMemory } from "eve/memory";
import { latestText } from "#lib/latest-text.js";
import { ownerScope } from "#lib/owner.js";
import { DEBRIEF_SCHEDULE } from "#lib/debrief.js";

/** Lets his chat see the latest workout debrief for a day. */
export default defineMemory({
  scope: ({ session }) => ownerScope(session.auth.current?.subject),
  provider: latestText({
    schedule: DEBRIEF_SCHEDULE,
    name: "workout debrief",
    keepDays: 1,
    prefix: "dom/workout-debrief",
  }),
});
