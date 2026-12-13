import { currentLanguage, Language } from "../i18n";

/** The marks money is written with: 1,000.5 in English, 1.000,5 in Vietnamese (as formatNumber). */
export function moneyMarks(language: Language) {
  return language === "vi" ? { group: ".", decimal: "," } : { group: ",", decimal: "." };
}

/**
 * The number in a typed or pasted amount. The current language's marks come first ("1.000" is a
 * thousand in Vietnamese), and a pasted amount written the other way still reads right: a mark
 * that shows up more than once groups thousands, and with both marks the last one is the decimal.
 */
export function parseMoneyInput(value: string, language: Language = currentLanguage()) {
  const clean = value.replace(/[^\d,.-]/g, "");
  if (!clean || clean === "-" || clean === "." || clean === ",") return 0;
  const sign = clean.trim().startsWith("-") ? -1 : 1;
  const unsigned = clean.replace(/-/g, "");

  const decimalIndex = resolveDecimalIndex(unsigned, moneyMarks(language));
  const integerPart = decimalIndex >= 0 ? unsigned.slice(0, decimalIndex).replace(/[.,]/g, "") : unsigned.replace(/[.,]/g, "");
  const fractionPart = decimalIndex >= 0 ? unsigned.slice(decimalIndex + 1).replace(/[.,]/g, "") : "";
  const parsed = Number(`${integerPart || "0"}${decimalIndex >= 0 ? `.${fractionPart}` : ""}`);
  return Number.isFinite(parsed) ? sign * parsed : 0;
}

let englishNumbers: Intl.NumberFormat | null = null;

/** An amount for an input box, grouped the way the app shows numbers (formatNumber). */
export function formatMoneyInput(value: number, language: Language = currentLanguage()) {
  if (!value) return "";
  englishNumbers ??= new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 });
  const english = englishNumbers.format(value);
  return language === "vi" ? english.replace(/[,.]/g, (mark) => (mark === "," ? "." : ",")) : english;
}

export function isValidMoneyAmount(value: number) {
  return Number.isFinite(value);
}

function resolveDecimalIndex(unsigned: string, marks: { group: string; decimal: string }) {
  const lastDot = unsigned.lastIndexOf(".");
  const lastComma = unsigned.lastIndexOf(",");
  if (lastDot >= 0 && lastComma >= 0) return Math.max(lastDot, lastComma);
  const mark = lastDot >= 0 ? "." : lastComma >= 0 ? "," : "";
  if (!mark) return -1;
  const last = unsigned.lastIndexOf(mark);
  // Said more than once, a mark can only group thousands: 1,500,000 / 1.500.000.
  if (unsigned.indexOf(mark) !== last) return -1;
  if (mark === marks.decimal) return last;
  // The grouping mark once: 1,000 is a thousand, but 12,99 (one or two digits after it) is a decimal.
  const fractionLength = unsigned.length - last - 1;
  return fractionLength > 0 && fractionLength <= 2 ? last : -1;
}

/** An amount box's text after an edit, and where the caret goes in it. */
export type MoneyEdit = { text: string; caret: number };

/**
 * Groups thousands while typing: the box held `before`, the keyboard made it `after`. Digits keep
 * their place, so the caret stays after the same digit however many marks come or go:
 * typing 1 0 0 0 gives 1 → 10 → 100 → 1.000 (Vietnamese).
 *
 * - The language's decimal mark starts the decimals (once): 12,99 / 12.99.
 * - The grouping mark key does nothing (grouping is automatic), except with `decimals` (a price in
 *   USD...) where typed at the end it starts the decimals, for keyboards that only have that key.
 * - Backspace on a grouping mark deletes the digit before it, rather than nothing.
 * - Pasting (several characters at once) reads the text as parseMoneyInput does.
 * - A leading minus is kept.
 */
export function typeMoneyInput(before: string, after: string, { language = currentLanguage(), decimals = false }: { language?: Language; decimals?: boolean } = {}): MoneyEdit {
  const marks = moneyMarks(language);
  // What changed: the part between the common start and the common end.
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start += 1;
  let endBefore = before.length;
  let endAfter = after.length;
  while (endBefore > start && endAfter > start && before[endBefore - 1] === after[endAfter - 1]) {
    endBefore -= 1;
    endAfter -= 1;
  }
  const inserted = after.slice(start, endAfter);
  const removed = before.slice(start, endBefore);

  if (inserted.length > 1) {
    // Pasted: read it as a whole and put the caret at the end.
    const value = parseMoneyInput(after, language);
    const negative = after.trim().startsWith("-") && value !== 0;
    const text = value ? formatMoneyInput(Math.abs(value), language) : "";
    const signed = negative ? `-${text}` : text;
    return { text: signed, caret: signed.length };
  }

  let raw = after;
  let caret = endAfter;
  if (!inserted && removed === marks.group && start > 0) {
    // Backspace on "1.|000" removes the 1, not only the mark that comes straight back.
    raw = after.slice(0, start - 1) + after.slice(start);
    caret = start - 1;
  }

  // The amount in plain form (digits, one "." for the decimals, maybe a leading "-"),
  // and how many of its characters sit before the caret.
  let plain = "";
  let plainCaret = 0;
  let hasDecimal = false;
  const typedAt = inserted ? start : -1;
  for (let index = 0; index < raw.length; index += 1) {
    const char = raw[index];
    let keep = "";
    if (char >= "0" && char <= "9") keep = char;
    else if (char === "-" && plain === "") keep = "-";
    else if (!hasDecimal && char === marks.decimal) keep = ".";
    else if (!hasDecimal && decimals && char === marks.group && index === typedAt && index === raw.length - 1) keep = ".";
    if (keep === ".") hasDecimal = true;
    plain += keep;
    if (index < caret) plainCaret += keep.length;
  }

  const negative = plain.startsWith("-");
  let body = negative ? plain.slice(1) : plain;
  let bodyCaret = negative ? Math.max(0, plainCaret - 1) : plainCaret;
  const point = body.indexOf(".");
  let integer = point >= 0 ? body.slice(0, point) : body;
  const fraction = point >= 0 ? body.slice(point + 1) : null;
  // No leading zeros (05 → 5), but 0 before the decimals (,5 → 0,5).
  const zeros = integer.length - integer.replace(/^0+/, "").length;
  const drop = fraction === null && zeros === integer.length ? Math.max(0, zeros - 1) : zeros;
  integer = integer.slice(drop);
  bodyCaret -= Math.min(drop, bodyCaret);
  if (fraction !== null && integer === "") {
    integer = "0";
    if (bodyCaret > 0) bodyCaret += 1;
  }

  // Group the integer part, keeping track of where the caret lands.
  let text = negative ? "-" : "";
  let caretOut = bodyCaret === 0 ? text.length : -1;
  let counted = 0;
  for (let index = 0; index < integer.length; index += 1) {
    if (index > 0 && (integer.length - index) % 3 === 0) text += marks.group;
    text += integer[index];
    counted += 1;
    if (counted === bodyCaret) caretOut = text.length;
  }
  if (fraction !== null) {
    text += marks.decimal;
    counted += 1;
    if (counted === bodyCaret) caretOut = text.length;
    for (const digit of fraction) {
      text += digit;
      counted += 1;
      if (counted === bodyCaret) caretOut = text.length;
    }
  }
  return { text, caret: caretOut < 0 ? text.length : caretOut };
}
