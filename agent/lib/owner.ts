/** True only for the phone number in DOM_OWNER_PHONE (E.164). Unset means nobody. */
export function isOwner(senderId: string): boolean {
  const owner = process.env.DOM_OWNER_PHONE?.trim();
  return !!owner && senderId === owner;
}

/** Shared storage scope for the owner on every channel. Null denies everyone else. */
export function ownerScope(subject: string | undefined): "owner" | null {
  return isOwner(subject ?? "") ? "owner" : null;
}
