interface SavedText {
  /** ISO time it was sent. */
  sentAt: string;
  text: string;
}

export function toSavedText(text: string, now = new Date()): string {
  return JSON.stringify({ sentAt: now.toISOString(), text } satisfies SavedText);
}

/** A saved text as context for his chat, or null once it is too old or unreadable. */
export function savedTextContext(
  saved: string | undefined,
  name: string,
  keepDays: number,
  now = new Date(),
): string | null {
  if (!saved) return null;
  let latest: SavedText;
  try {
    latest = JSON.parse(saved);
  } catch {
    return null;
  }
  const age = now.getTime() - Date.parse(latest.sentAt);
  if (!latest.text || !(age < keepDays * 86_400_000)) return null;
  return `The ${name} you texted Matthew at ${latest.sentAt} (UTC):\n\n${latest.text}`;
}
