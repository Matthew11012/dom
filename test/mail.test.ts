import assert from "node:assert/strict";
import { test } from "node:test";
import {
  bodyTexts,
  cleanField,
  gmailLink,
  htmlToText,
  isSensitive,
  stripLinks,
} from "../agent/lib/mail.ts";

const b64 = (text: string) => Buffer.from(text).toString("base64url");

test("withholds login codes, password resets and security alerts", () => {
  for (const headline of [
    "Your verification code",
    "123456 is your Instagram code",
    "G-482913 is your Google verification code",
    "Your code is 482 913",
    "Your one-time password",
    "Sign-in link for Notion",
    "Reset your password",
    "Reset your Strava password",
    "Password reset request",
    "Your password was changed",
    "Security alert",
    "New sign-in on Windows",
    "Unusual activity on your account",
    "Verify your email address",
    "Kode verifikasi Anda",
    "Your veri\u200Bfication code",
    "Your ｖerification code",
  ]) {
    assert.equal(isSensitive({ headline }), true, headline);
  }
});

test("withholds a code that appears only in the body", () => {
  assert.equal(isSensitive({ headline: "Hello from Acme", body: "Your code is: 482913" }), true);
  assert.equal(
    isSensitive({ headline: "Hello", body: htmlToText("<p>Your <b>verification</b>\n<i>code</i></p>") }),
    true,
  );
});

test("lets ordinary mail through", () => {
  for (const headline of [
    "Bike check-in opens Saturday 9am",
    "Interview on Thursday: graduate AI engineer",
    "Your invoice INV-20931 is due",
    "Use discount code SAVE20 this weekend",
    "Venue post code: 4870",
    "Your booking reference is QF7K2P",
    "Swim session moved to 6:30",
  ]) {
    assert.equal(isSensitive({ headline }), false, headline);
  }
  assert.equal(
    isSensitive({ headline: "June newsletter", body: "Verify your email to keep getting this." }),
    false,
  );
});

test("strips links but keeps addresses and ordinary text", () => {
  assert.equal(stripLinks("go https://evil.com/?q=secret now"), "go [link] now");
  assert.equal(stripLinks("evil.com/a?q=secret"), "[link]");
  assert.equal(stripLinks("evil.com?q=secret"), "[link]");
  assert.equal(stripLinks("www.evil.com"), "[link]");
  assert.equal(stripLinks("Race <info@ironman.com> at 6.30am"), "Race <info@ironman.com> at 6.30am");
  assert.equal(cleanField("a\nb\u200B https://x.co/1", 50), "a b [link]");
  assert.equal(cleanField("abcdef", 3), "abc…");
});

test("reads nested text and HTML, and skips attachments", () => {
  const { text, html } = bodyTexts({
    mimeType: "multipart/mixed",
    parts: [
      {
        mimeType: "multipart/alternative",
        parts: [
          { mimeType: "text/plain", body: { data: b64("Check-in 9am ☀") } },
          { mimeType: "text/html", body: { data: b64("<style>x{}</style><p>Check&#45;in</p><p>9am</p>") } },
        ],
      },
      { mimeType: "text/plain", filename: "notes.txt", body: { data: b64("attached") } },
    ],
  });
  assert.equal(text, "Check-in 9am ☀");
  assert.equal(html, "Check-in\n9am");
});

test("builds a Gmail link only from a real message id", () => {
  assert.equal(gmailLink("18f2ab34cd56ef78"), "https://mail.google.com/mail/u/0/#all/18f2ab34cd56ef78");
  assert.equal(gmailLink("x?q=secret"), null);
});
