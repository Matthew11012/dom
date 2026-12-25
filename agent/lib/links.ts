/** The one form two spellings of an address share, or null when it isn't a web address. */
export function normalizeUrl(raw: string): string | null {
  const withScheme = /^https?:\/\//i.test(raw) ? raw.replace(/^http:/i, "https:") : `https://${raw}`;
  try {
    const url = new URL(withScheme);
    url.hash = "";
    return url.href;
  } catch {
    return null;
  }
}

const FULL_URL = /\bhttps?:\/\/[^\s<>"“”]+/gi;
const BARE_URL = /(?<![@\w./:-])(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?][^\s<>"“”]*)?(?![\w@])/gi;

/** Web addresses in a message, without the punctuation around them. */
export function findUrls(text: string): string[] {
  const full = text.match(FULL_URL) ?? [];
  const bare = text.replace(FULL_URL, " ").match(BARE_URL) ?? [];
  const urls = [...full, ...bare].map((url) => normalizeUrl(trimPunctuation(url)));
  return [...new Set(urls.filter((url) => url !== null))];
}

function trimPunctuation(url: string): string {
  const trimmed = url.replace(/[.,;:!?'’*\]]+$/, "");
  // Keep the bracket in links such as wikipedia.org/wiki/Ironman_(triathlon).
  if (trimmed.endsWith(")") && !trimmed.includes("(")) return trimPunctuation(trimmed.slice(0, -1));
  return trimmed;
}
