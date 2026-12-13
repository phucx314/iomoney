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
/**
 * A request's code (money coming in, see requestQr.ts) waits longer: the person who owes may pay
 * days after seeing the QR. A week, then it is forgotten.
 */
export const REQUEST_CODE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** Tries before giving up on a code no other waiting code has (32^4 codes: never reached in practice). */
const UNIQUE_TRIES = 50;
/** What the notification reader looks for (the same pattern is in the Kotlin service). */
export const PAY_CODE_PATTERN = /IOM[A-Z2-9]{4}/gi;

/** "IOM7K2Q". `random` returns [0, 1), like Math.random. */
export function newPayCode(random: () => number = Math.random) {
  let code = PAY_CODE_PREFIX;
  for (let i = 0; i < 4; i += 1) code += PAY_CODE_ALPHABET[Math.min(PAY_CODE_ALPHABET.length - 1, Math.floor(random() * PAY_CODE_ALPHABET.length))];
  return code;
}

/** A new code that is none of `taken` (codes waiting or kept, either way), so one code means one transfer. */
export function newUniquePayCode(taken: Iterable<string>, random: () => number = Math.random) {
  const used = new Set([...taken].map((code) => code.toUpperCase()));
  for (let i = 0; i < UNIQUE_TRIES; i += 1) {
    const code = newPayCode(random);
    if (!used.has(code)) return code;
  }
  throw new Error("no free pay code");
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

/**
 * "out": a quick pay (money I send, recorded when the notification comes); "in": a request (money
 * coming to me, recorded only after the user says so). Both look alike ("IOM" and four characters:
 * the notification reader looks for one pattern); the app knows which is which from where it saved it.
 */
export type PayCodeDirection = "out" | "in";

export type PendingPayCode = { code: string; expiresAt: string; direction?: PayCodeDirection };

/** The first code in the text that is still waiting (not expired at `now`), or null. */
export function matchPendingCode(text: string, pending: PendingPayCode[], now: Date) {
  const waiting = new Map(pending.filter((item) => Date.parse(item.expiresAt) > now.getTime()).map((item) => [item.code.toUpperCase(), item]));
  return findPayCodes(text).find((code) => waiting.has(code)) ?? null;
}

/** The first waiting code in the text and which way its money goes ("out" when not said), or null. */
export function findWaitingCode(text: string, pending: PendingPayCode[], now: Date): { code: string; direction: PayCodeDirection } | null {
  const code = matchPendingCode(text, pending, now);
  if (!code) return null;
  return { code, direction: pending.find((item) => item.code.toUpperCase() === code)?.direction ?? "out" };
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
