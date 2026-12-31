/** The tool name eve gives the agent that changes Dom's own code. */
export const BUILDER = "self-modification-remote__modify";
/** The builder's own tool that opens the draft pull request. */
const PUBLISH = "publish";
/** Every pull request description has these. AGENTS.md says what goes under each. */
const HEADINGS = ["## Summary", "## Changes", "## Testing"];

/**
 * eve's approval text shows only the first sentence of the request, and Matthew wants just that. So
 * the first line must be one short summary, or he would approve half a sentence or a wall of text.
 */
function hasShortSummary(message: unknown) {
  const summary = typeof message === "string" ? message.trim().split("\n")[0]!.trim() : "";
  return summary.length > 0 && summary.length <= 100 && !/[.!?](\s|$)/.test(summary);
}

/**
 * Starting the builder needs Matthew's yes, because Dom reads email and may not change itself
 * because of something it read. That yes also covers opening the draft pull request: he reviews
 * that on GitHub, and nothing is live until he merges it. Reminders run as Matthew too, and nobody
 * typed those just now, so scheduled runs are refused.
 */
export function codeChangeApproval(toolName: string, input: unknown, scheduled: boolean) {
  if (toolName !== BUILDER && toolName !== PUBLISH) return undefined;
  if (scheduled) {
    return { type: "denied" as const, reason: "Scheduled runs can't change Dom's code." };
  }
  if (toolName === PUBLISH) {
    const summary = String((input as { summary?: unknown } | null | undefined)?.summary);
    if (HEADINGS.every((heading) => summary.split("\n").includes(heading))) return undefined;
    return {
      type: "denied" as const,
      reason: `Not published yet. Rewrite the summary with the headings ${HEADINGS.join(", ")}, as AGENTS.md describes under "Write pull requests", and publish again.`,
    };
  }
  if (!hasShortSummary((input as { message?: unknown } | null | undefined)?.message)) {
    return {
      type: "denied" as const,
      reason:
        "Matthew wasn't asked. Call this again with a first line that sums up the change in under 100 characters, as one plain phrase with no full stop. Put the details on the lines below it.",
    };
  }
  return "user-approval" as const;
}
