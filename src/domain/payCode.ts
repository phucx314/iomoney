import { TRANSFER_NOTE_MAX } from "./vietqr";

/**
 * Pay codes: a short code put in the transfer note of a quick pay ("Linh tra no IOM7K2Q"), so the
 * bank's notification for that transfer can be told apart from every other one. Experimental, behind
 * a build flag and a setting (see modules/notify-pay).
 */

/** Letters and digits that cannot be mistaken for each other: no 0/O and no 1/I. */
export const PAY_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const PAY_CODE_PREFIX = "IOM";
export const PAY_CODE_LENGTH = PAY_CODE_PREFIX.length + 4;
/** A code waits this long for its bank notification, then it is forgotten. */
export const PAY_CODE_TTL_MS = 48 * 60 * 60 * 1000;
/** What the notification reader looks for (the same pattern is in the Kotlin service). */
export const PAY_CODE_PATTERN = /IOM[A-Z2-9]{4}/gi;

/** "IOM7K2Q". `random` returns [0, 1), like Math.random. */
export function newPayCode(random: () => number = Math.random) {
  let code = PAY_CODE_PREFIX;
  for (let i = 0; i < 4; i += 1) code += PAY_CODE_ALPHABET[Math.min(PAY_CODE_ALPHABET.length - 1, Math.floor(random() * PAY_CODE_ALPHABET.length))];
  return code;
}

/**
 * The transfer note with the code at the end, within TRANSFER_NOTE_MAX: the note (already cleaned)
 * is shortened first, so the code is never cut.
 */
export function withPayCode(note: string, code: string) {
  const room = TRANSFER_NOTE_MAX - code.length - 1;
  const base = room > 0 ? note.slice(0, room).trim() : "";
  return base ? `${base} ${code}` : code;
}

/** Codes found in a text, upper case, each once ("iom7k2q" is found as "IOM7K2Q"). */
export function findPayCodes(text: string) {
  return [...new Set((text.match(PAY_CODE_PATTERN) ?? []).map((code) => code.toUpperCase()))];
}

export type PendingPayCode = { code: string; expiresAt: string };

/** The first code in the text that is still waiting (not expired at `now`), or null. */
export function matchPendingCode(text: string, pending: PendingPayCode[], now: Date) {
  const waiting = new Map(pending.filter((item) => Date.parse(item.expiresAt) > now.getTime()).map((item) => [item.code.toUpperCase(), item]));
  return findPayCodes(text).find((code) => waiting.has(code)) ?? null;
}

const CURRENCY = String.raw`(?:VND|VNĐ|đồng|dong|đ|d|₫)(?![\p{L}\p{N}])`;
const NUMBER = String.raw`[+-]?\s?\d[\d.,]*\d|[+-]?\s?\d`;

/** "500,000", "1.200.000", "500,000.00" -> whole VND; null when it does not look like money. */
function money(text: string): number | null {
  const parts = text.replace(/[+\-\s]/g, "").split(/[.,]/);
  // A last group that is not three digits is cents ("500,000.00").
  if (parts.length > 1 && parts[parts.length - 1].length !== 3) parts.pop();
  if (parts.slice(1).some((part) => part.length !== 3)) return null;
  const value = Number(parts.join(""));
  return Number.isFinite(value) && value > 0 ? value : null;
}

/**
 * The amount of the transfer in a bank notification: "-500,000VND", "-500.000 VND",
 * "GD: -1,200,000 VND", "So tien: 500.000d". An amount with a sign comes first (the balance after it,
 * "SD: 9,500,000VND", has none), then one after "so tien" / "GD" / "ST", then any amount with a currency.
 */
export function parseNotificationAmount(text: string): number | null {
  const withCurrency = [...text.matchAll(new RegExp(`(${NUMBER})\\s*${CURRENCY}`, "giu"))];
  const signed = withCurrency.find((match) => /^[+-]/.test(match[1].trim()));
  if (signed) return money(signed[1]);
  const labelled = text.match(new RegExp(`(?:so tien|số tiền|GD|ST)\\s*:?\\s*(${NUMBER})`, "iu"));
  if (labelled) {
    const value = money(labelled[1]);
    if (value) return value;
  }
  for (const match of withCurrency) {
    const value = money(match[1]);
    if (value) return value;
  }
  return null;
}
