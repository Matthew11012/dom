/** True only for the phone number in DOM_OWNER_PHONE (E.164). Unset means nobody. */
export function isOwner(senderId: string): boolean {
  const owner = process.env.DOM_OWNER_PHONE?.trim();
  return !!owner && senderId === owner;
}

/** Shared storage scope for the owner on every channel. Null denies everyone else. */
export function ownerScope(subject: string | undefined): "owner" | null {
  return isOwner(subject ?? "") ? "owner" : null;
}

/**
 * Who the memory belongs to. Null turns it off. `eve dev` and evals sign in as `local-dev`, which
 * counts as Matthew only off Vercel, where memory lives in the process and holds nothing real.
 */
export function memoryScope(
  auth: { subject?: string; authenticator: string } | null | undefined,
  onVercel: boolean,
): "owner" | null {
  if (!onVercel && auth?.authenticator === "local-dev") return "owner";
  return ownerScope(auth?.subject);
}
