import { expiryText, parseExpiryInput } from "../domain/accounts";
import type { MoneyEdit } from "./moneyInput";

/**
 * A card's expiry box formats itself while typing, as card forms do (numeric keyboards have no
 * "/"): 1 → 1, 12 → 12/, 122 → 12/2, 1226 → 12/26, at most MM/YY.
 *
 * - A first digit 2–9 can only be a month on its own: 4 → 04/. So can 1 followed by 3–9: 13 → 01/3.
 * - 00 is no month: the second 0 is left out.
 * - Backspace right after the "/" takes the digit before it too, so the slash never gets stuck.
 * - Pasting (several characters at once) "12/26", "1226" or "12-2026" gives 12/26; what is no
 *   date stays as pasted.
 *
 * Only the display: parseExpiryInput still reads what is saved. The caret goes to the end.
 */
export function typeExpiryInput(before: string, after: string): MoneyEdit {
  const done = (text: string) => ({ text, caret: text.length });
  if (after.length - before.length > 1) {
    const parsed = parseExpiryInput(after);
    // Not a date (13/26): left as pasted, so saving says what is wrong instead of guessing.
    return done(parsed ? expiryText(parsed) : after.trim());
  }
  let digits = after.replace(/\D/g, "");
  // "12/" → backspace → "12": the slash went, so does the 2.
  if (before.endsWith("/") && after === before.slice(0, -1)) digits = digits.slice(0, -1);
  // A typed separator after one digit: 1/ → 01/.
  if (digits.length === 1 && /[/.\- ]$/.test(after) && digits !== "0") digits = `0${digits}`;
  if (digits.length >= 1 && digits[0] >= "2") digits = `0${digits}`;
  if (digits.length >= 2 && digits[0] === "1" && digits[1] > "2") digits = `01${digits.slice(1)}`;
  if (digits.startsWith("00")) digits = `0${digits.slice(2)}`;
  digits = digits.slice(0, 4);
  return done(digits.length >= 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits);
}
