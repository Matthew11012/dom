import { defineTool } from "eve/tools";
import { z } from "zod";
import { gmailGet } from "#lib/gmail.js";
import {
  bodyTexts,
  cleanField,
  header,
  isSensitive,
  stripLinks,
  truncate,
  type GmailPart,
} from "#lib/mail.js";

const MAX_BODY = 12_000;

export default defineTool({
  description:
    "Read the text of one email by the id from search_mail. Links and attachments are left out. Returns `withheld: true` for login codes, password resets and security alerts.",
  inputSchema: z.object({ id: z.string().regex(/^[0-9a-f]{8,32}$/) }),
  async execute({ id }, ctx) {
    const message = await gmailGet<{ snippet?: string; payload?: GmailPart }>(
      ctx,
      `messages/${id}`,
      { format: "full", fields: "snippet,payload" },
    );
    const from = header(message.payload, "From");
    const subject = header(message.payload, "Subject");
    const { text, html } = bodyTexts(message.payload);
    if (
      isSensitive({
        headline: `${from}\n${subject}\n${message.snippet ?? ""}`,
        body: `${text}\n${html}`,
      })
    ) {
      return { id, withheld: true as const };
    }
    return {
      id,
      withheld: false as const,
      from: cleanField(from, 150),
      to: cleanField(header(message.payload, "To"), 200),
      subject: cleanField(subject, 200),
      date: cleanField(header(message.payload, "Date"), 60),
      body: truncate(stripLinks(text.trim() || html), MAX_BODY),
    };
  },
});
