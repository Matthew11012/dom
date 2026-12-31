/** The text of one saved entry, from the document `fileMemory()` keeps: one `number: text` per line. */
export function savedEntry(document: string | undefined, index: number): string | null {
  const line = document?.split("\n").find((entry) => entry.startsWith(`${index}: `));
  return line ? line.slice(`${index}: `.length) : null;
}

/** On unless DOM_MEMORY_APPROVAL is exactly "off", so a missing or mistyped value stays safe. */
export function memoryApprovalEnabled(): boolean {
  return process.env.DOM_MEMORY_APPROVAL?.trim().toLowerCase() !== "off";
}

export function savePrompt(text: string): string {
  return `Remember this? "${text}"`;
}

export function removePrompt(document: string | undefined, index: number): string {
  const text = savedEntry(document, index);
  return text ? `Forget this? "${text}"` : `Forget saved memory number ${index}?`;
}
