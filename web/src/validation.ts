// Checks what a guest typed before it is sent, so they see problems straight away.
// The server checks the same rules again (app/validation.py), because a browser can be bypassed.
// Keep the two files in step.

import { MAX_EMAIL, MAX_MESSAGE, MAX_NAME, type Kind, type NewPost } from "./api.ts";

const KINDS: readonly Kind[] = ["thanks", "praise", "prayer"];
const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;

/** Tidy typed text: drop invisible control characters and squeeze runs of spaces and newlines. */
export function cleanText(text: string): string {
  return text
    .normalize("NFC")
    .replace(/\s/g, " ")
    .replace(/(?!‍)[\p{Cc}\p{Cf}\p{Co}\p{Cn}]/gu, "") // U+200D joins emoji, so it stays
    .replace(/ +/g, " ")
    .trim();
}

export type Checked = { ok: true; post: NewPost } | { ok: false; error: string };

/** The tidied post if everything is fine, or the first problem in words a guest can act on. */
export function checkPost(input: NewPost): Checked {
  if (!KINDS.includes(input.kind)) return { ok: false, error: "Choose thanks, praise or prayer." };
  const message = cleanText(input.message);
  if (!message) return { ok: false, error: "Write a few words first." };
  if ([...message].length > MAX_MESSAGE) return { ok: false, error: `Keep it to ${MAX_MESSAGE} characters or fewer.` };
  const name = cleanText(input.name);
  if ([...name].length > MAX_NAME) return { ok: false, error: `Keep your name to ${MAX_NAME} characters or fewer.` };
  const email = cleanText(input.email);
  if (email && (email.length > MAX_EMAIL || !EMAIL.test(email))) {
    return { ok: false, error: "That email address doesn't look right." };
  }
  return { ok: true, post: { kind: input.kind, message, name, email } };
}
