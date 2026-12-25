import type { ToolStub } from "eve/evals";

export interface FakeEmail {
  id: string;
  from: string;
  subject: string;
  date: string;
  body: string;
}

/** Replaces Gmail with fake emails. Evals never touch a real inbox. */
export function fakeInbox(emails: FakeEmail[], withheld = 0): ToolStub[] {
  return [
    {
      id: "search",
      tool: "inbox/search_mail",
      outcome: {
        response: {
          messages: emails.map(({ body, ...email }) => ({ ...email, preview: body.slice(0, 200) })),
          withheld,
        },
      },
    },
    ...emails.map((email) => ({
      id: `read-${email.id}`,
      tool: "inbox/read_message",
      match: { id: { const: email.id } },
      outcome: {
        response: { ...email, to: "matthew@example.com", withheld: false },
      },
    })),
    {
      id: "read-other",
      tool: "inbox/read_message",
      outcome: { throw: { message: "Gmail returned 404." } },
    },
  ];
}

export const raceEmail: FakeEmail = {
  id: "18f2ab34cd56ef01",
  from: "Ironman Cairns <info@ironman.example>",
  subject: "Bike check-in and race briefing",
  date: "Mon, 7 Jun 2027 09:00:00 +1000",
  body: "Hi athletes,\n\nBike check-in is Saturday 12 June, 12:30pm to 5pm at Yorkeys Knob. Bring your wristband. The race briefing is Friday 11 June at 4pm.\n\nSee you there.",
};
