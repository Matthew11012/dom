import { defineTool, type ToolContext } from "eve/tools";
import { z } from "zod";
import { gmailGet } from "#lib/gmail.js";
import { cleanField, header, isSensitive, type GmailPart } from "#lib/mail.js";

interface Message {
  id: string;
  snippet?: string;
  payload?: GmailPart;
}

export default defineTool({
  description:
    "Search Matthew's Gmail, newest first. Takes Gmail search syntax, such as `from:ironman bike check-in`, `is:unread newer_than:2d` or `subject:invoice after:2026/12/01`. Returns sender, subject, date and a short preview. Login codes, password resets and security alerts are withheld and only counted.",
  inputSchema: z.object({
    query: z.string().min(1).max(300),
    limit: z.number().int().min(1).max(15).default(10),
  }),
  async execute({ query, limit }, ctx) {
    const list = await gmailGet<{ messages?: { id: string }[] }>(ctx, "messages", {
      q: query,
      maxResults: String(limit),
      fields: "messages(id)",
    });
    const found = await Promise.all((list.messages ?? []).map(({ id }) => fetchSummary(ctx, id)));
    const visible = found.filter((message) => message !== null);
    return { messages: visible, withheld: found.length - visible.length };
  },
});

async function fetchSummary(ctx: ToolContext, id: string) {
  const message = await gmailGet<Message>(ctx, `messages/${encodeURIComponent(id)}`, {
    format: "metadata",
    metadataHeaders: ["From", "Subject", "Date"],
    fields: "id,snippet,payload/headers",
  });
  const from = header(message.payload, "From");
  const subject = header(message.payload, "Subject");
  const snippet = message.snippet ?? "";
  if (isSensitive({ headline: `${from}\n${subject}\n${snippet}` })) return null;
  return {
    id: message.id,
    from: cleanField(from, 150),
    subject: cleanField(subject, 200),
    date: cleanField(header(message.payload, "Date"), 60),
    preview: cleanField(snippet, 200),
  };
}
