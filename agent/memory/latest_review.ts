import { defineMemory } from "eve/memory";
import { latestText } from "#lib/latest-text.js";
import { ownerScope } from "#lib/owner.js";
import { REVIEW_SCHEDULE } from "#lib/weekly-review.js";

/** Lets his chat see the latest weekly review for a week. */
export default defineMemory({
  scope: ({ session }) => ownerScope(session.auth.current?.subject),
  provider: latestText({
    schedule: REVIEW_SCHEDULE,
    name: "weekly training review",
    keepDays: 7,
    prefix: "dom/weekly-review",
  }),
});
