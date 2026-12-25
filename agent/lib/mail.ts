/** Pure helpers that decide what email text a model may see. No network, no secrets. */

const CODES = [
  /\b(verification|security|log-?in|sign-?in|one[- ]time|single[- ]use|authentication|two[- ]factor|2-step|recovery|backup)[\s-]+(verification[\s-]+)?(codes?|pin|password|passcode|link)\b/i,
  /\b(otp|passcode|magic link)\b/i,
  /(?<!\b(?:post|postal|zip|area|dress|promo|discount|voucher|coupon) )\b(code|pin)( is:?|:)\s*[a-z]{0,3}-?\d{3,4}[\s-]?\d{0,4}\b/i,
  /\b[a-z]{0,3}-?\d{4,8} is your\b/i,
  /\b(enter|use) (this|the|the following|your) (\d-digit )?code\b/i,
  /\bkode (verifikasi|otp|keamanan|masuk)\b/i,
];
const PASSWORDS = [
  /\b(reset|change|recover|forgot(ten)?|create)( your| the| my| a new)?( \w+)? password\b/i,
  /\bpassword (reset|change|recovery)\b/i,
  /\bpassword (was|has been) (reset|changed)\b/i,
  /\b(reset|ubah|lupa) kata sandi\b/i,
];
const ALERTS = [
  /\bsecurity (alert|notice|notification|warning)\b/i,
  /\bnew (sign-?in|log-?in|device)\b/i,
  /\b(unusual|suspicious) (activity|sign-?in|log-?in|attempt)/i,
  /\b(verify|confirm) (your|this) (email|e-mail|account|identity|device)\b/i,
  /\b(recovery (email|phone)|app password|2-step verification|two-factor)\b/i,
];

/**
 * True for login codes, password resets and account security mail. Deliberately broad:
 * a false alarm costs a look in Gmail, a miss could hand over an account.
 */
export function isSensitive({ headline, body = "" }: { headline: string; body?: string }): boolean {
  const top = plain(headline);
  const text = plain(body);
  return (
    [...CODES, ...PASSWORDS, ...ALERTS].some((rule) => rule.test(top)) ||
    // Ordinary mail often has "security" or "verify your email" in its footer, so skip ALERTS here.
    [...CODES, ...PASSWORDS].some((rule) => rule.test(text))
  );
}

/** Removes invisible characters, which can hide text from him or split a word past the rules above. */
function plain(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[\p{Cf}\u034F\u115F\u1160\u3164]/gu, "")
    .replace(/\s+/g, " ");
}

/** Drops links. A link preview can fetch a URL without a tap, which would leak whatever is in it. */
export function stripLinks(text: string): string {
  return text
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, "[link]")
    .replace(/\bwww\.\S+/gi, "[link]")
    .replace(/(?<![@\w.-])(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?[/?#]\S*/gi, "[link]");
}

/** One clean, single-line, length-capped field. */
export function cleanField(text: string, max: number): string {
  return truncate(stripLinks(plain(text)).trim(), max);
}

export function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

export interface GmailPart {
  mimeType?: string;
  filename?: string;
  headers?: { name: string; value: string }[];
  body?: { data?: string };
  parts?: GmailPart[];
}

export function header(part: GmailPart | undefined, name: string): string {
  return part?.headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? "";
}

/** Every text body, so a code that exists only in the HTML version still reaches the rules. */
export function bodyTexts(part: GmailPart | undefined): { text: string; html: string } {
  if (!part) return { text: "", html: "" };
  if (part.parts?.length) {
    const children = part.parts.map(bodyTexts);
    return {
      text: children.map((c) => c.text).filter(Boolean).join("\n"),
      html: children.map((c) => c.html).filter(Boolean).join("\n"),
    };
  }
  if (part.filename || !part.body?.data) return { text: "", html: "" };
  const content = Buffer.from(part.body.data, "base64url").toString("utf8");
  if (part.mimeType === "text/plain") return { text: content, html: "" };
  if (part.mimeType === "text/html") return { text: "", html: htmlToText(content) };
  return { text: "", html: "" };
}

export function htmlToText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(style|script|head|title)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<(br|\/p|\/div|\/tr|\/li|\/h[1-6])\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#(\d{1,7});/g, (_, n) => codePoint(Number(n)))
    .replace(/&#x([0-9a-f]{1,6});/gi, (_, n) => codePoint(Number.parseInt(n, 16)))
    .replace(/&amp;/gi, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
}

function codePoint(n: number): string {
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
}

const MESSAGE_ID = /^[0-9a-f]{8,32}$/;

/** Built here from the ID, never taken from model output. */
export function gmailLink(id: string): string | null {
  return MESSAGE_ID.test(id) ? `https://mail.google.com/mail/u/0/#all/${id}` : null;
}
