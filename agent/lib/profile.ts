/** The text of one saved entry, from the document `fileMemory()` keeps: one `number: text` per line. */
export function savedEntry(document: string | undefined, index: number): string | null {
  const line = document?.split("\n").find((entry) => entry.startsWith(`${index}: `));
  return line ? line.slice(`${index}: `.length) : null;
}

export function savePrompt(text: string): string {
  return `Remember this? "${text}"`;
}

export function removePrompt(document: string | undefined, index: number): string {
  const text = savedEntry(document, index);
  return text ? `Forget this? "${text}"` : `Forget saved memory number ${index}?`;
}
