/** The tool name eve gives the agent that changes Dom's own code. */
export const BUILDER = "self-modification-remote__modify";
/** The builder's own tool that opens the draft pull request. */
const PUBLISH = "publish";

/**
 * Starting the builder and opening its pull request each need Matthew's yes. The repo is public and
 * Dom reads email, so neither may happen because of something Dom read. Reminders run as Matthew
 * too, and nobody typed those just now, so scheduled runs are refused.
 */
export function codeChangeApproval(toolName: string, scheduled: boolean) {
  if (toolName !== BUILDER && toolName !== PUBLISH) return undefined;
  if (scheduled) {
    return { type: "denied" as const, reason: "Scheduled runs can't change Dom's code." };
  }
  return "user-approval" as const;
}

/**
 * What Matthew is about to approve. eve's own prompt says only "Approve publish?", so this text is
 * sent just before it. Null for every other tool.
 */
export function describeCodeChange(toolName: string, input: unknown): string | null {
  const field = (name: string) => {
    const value = (input as Record<string, unknown> | null | undefined)?.[name];
    return typeof value === "string" ? value.trim() : "(missing)";
  };
  if (toolName === BUILDER) return `Change my own code? I'd ask the builder:\n\n${field("message")}`;
  if (toolName === PUBLISH) {
    return `Open this as a draft pull request? The repo is public.\n\n${field("title")}\n\n${field("summary")}`;
  }
  return null;
}
