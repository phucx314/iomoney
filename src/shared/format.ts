import { monthKeyFromDate } from "../data/csv";
import { wholeMonthsOf } from "../domain/periodRange";
import { PeriodFilter } from "../domain/types";
import { currentLanguage, t } from "../i18n";
import { paletteColor } from "../theme/color";

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Plain number in the current language: 300,000 (English) or 300.000 (Vietnamese). */
export function formatNumber(value: number) {
  return formatNumberIn(value, currentLanguage());
}

let englishNumbers: Intl.NumberFormat | null = null;

/** Grouping done by hand (swap , and .) so it does not depend on the phone's Intl data. */
function formatNumberIn(value: number, language: "en" | "vi") {
  // Kept: setting up a NumberFormat costs far more than formatting, and every row formats an amount.
  englishNumbers ??= new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 });
  const english = englishNumbers.format(value);
  return language === "vi" ? english.replace(/[,.]/g, (mark) => (mark === "," ? "." : ",")) : english;
}

/** 300,000 VND in English, 300.000đ in Vietnamese. */
export function formatVnd(value: number) {
  return formatVndIn(value, currentLanguage());
}

/** formatVnd in a given language (a reminder message follows its template's language). */
export function formatVndIn(value: number, language: "en" | "vi") {
  const formatted = formatNumberIn(Math.abs(value), language);
  const money = language === "vi" ? `${formatted}đ` : `${formatted} VND`;
  return value < 0 ? `-${money}` : money;
}

/**
 * An amount marked "not sure": "≈ 500.000đ?" for an estimate, "?đ" / "? VND" when it is not
 * known yet (0). Not marked: the plain amount. `format` picks the plain style (e.g. signed).
 */
export function formatVndMaybe(value: number, uncertain: boolean | null | undefined, format: (value: number) => string = formatVnd) {
  if (!uncertain) return format(value);
  if (!value) return currentLanguage() === "vi" ? "?đ" : "? VND";
  return `≈ ${format(value)}?`;
}

/** "≈ " in front of a total that includes amounts marked "not sure". */
export function approx(text: string, includesUncertain: boolean | null | undefined) {
  return includesUncertain ? `≈ ${text}` : text;
}

export function formatSignedVnd(value: number) {
  if (value > 0) return `+${formatVnd(value)}`;
  return formatVnd(value);
}

/** Signed amount without the currency suffix, for places that label the currency once. */
export function formatSignedNumber(value: number) {
  const formatted = formatNumber(Math.abs(value));
  if (value > 0) return `+${formatted}`;
  if (value < 0) return `-${formatted}`;
  return formatted;
}

/** Short amount for charts and widgets: 1.5M / 300K in English, 1,5tr / 300k in Vietnamese. */
export function compactVnd(value: number) {
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  const vi = currentLanguage() === "vi";
  const units: [number, string, string][] = [
    [1_000_000_000_000, "T", " nghìn tỷ"],
    [1_000_000_000, "B", " tỷ"],
    [1_000_000, "M", "tr"],
    [1_000, "K", "k"]
  ];
  for (const [size, en, viUnit] of units) {
    if (abs >= size) return `${sign}${trim(abs / size, vi)}${vi ? viUnit : en}`;
  }
  return `${sign}${trim(abs, vi)}`;
}

/** "Nov 2026" in English, "Th11 2026" in Vietnamese. */
export function monthLabel(month: string) {
  if (month === "all") return t("All time");
  const [year, mm] = month.split("-");
  if (currentLanguage() === "vi") return `Th${Number(mm)} ${year}`;
  return `${MONTH_NAMES[Number(mm) - 1] ?? mm} ${year}`;
}

export function dateToMonthLabel(date: string) {
  return monthLabel(monthKeyFromDate(date));
}

/** Stable color for a category, picked from the active theme's category palette. */
export function categoryColor(category: string, palette: string[]) {
  return paletteColor(category, palette);
}

function trim(value: number, decimalComma = false) {
  const text = value.toFixed(value >= 10 ? 0 : 1).replace(/\.0$/, "");
  return decimalComma ? text.replace(".", ",") : text;
}

/**
 * A date range (dd/MM/yyyy) as short as it reads clearly, for the Dashboard hero's period chip only
 * (other places keep the full dates), the dash between thin spaces: the year once when both dates share it ("01/11 – 15/12/2025"),
 * none in the current year ("01/11 – 15/12"), both when the range crosses a year. One day: that day.
 */
export function compactRangeLabel(startDate: string, endDate: string, currentYear = new Date().getFullYear()): string {
  const parse = (date: string) => /^(\d{2}\/\d{2})\/(\d{4})$/.exec(date);
  const start = parse(startDate);
  const end = parse(endDate);
  if (!start || !end) return `${startDate} – ${endDate}`;
  if (start[2] !== end[2]) return `${startDate} – ${endDate}`;
  const year = start[2] === String(currentYear) ? "" : `/${start[2]}`;
  return startDate === endDate ? `${start[1]}${year}` : `${start[1]} – ${end[1]}${year}`;
}

/**
 * Whole months as a range: "Th11 – Th12/2026" / "Nov – Dec 2026", the year on both ends across
 * years ("Th11/2025 – Th2/2026" / "Nov 2025 – Feb 2026"); one month reads like the month itself.
 */
export function monthsRangeLabel(from: string, to: string, currentYear?: number): string {
  if (from === to) return monthLabel(from);
  const [fromYear, fromMonth] = from.split("-").map(Number);
  const [toYear, toMonth] = to.split("-").map(Number);
  const dash = "\u2009–\u2009";
  const name = (month: number) => MONTH_NAMES[month - 1] ?? String(month);
  // The hero's short chip: no year when both months are in the current one.
  if (fromYear === toYear && toYear === currentYear) {
    return currentLanguage() === "vi" ? `Th${fromMonth}${dash}Th${toMonth}` : `${name(fromMonth)}${dash}${name(toMonth)}`;
  }
  if (currentLanguage() === "vi") {
    return fromYear === toYear ? `Th${fromMonth}${dash}Th${toMonth}/${toYear}` : `Th${fromMonth}/${fromYear}${dash}Th${toMonth}/${toYear}`;
  }
  return fromYear === toYear ? `${name(fromMonth)}${dash}${name(toMonth)} ${toYear}` : `${name(fromMonth)} ${fromYear}${dash}${name(toMonth)} ${toYear}`;
}

/**
 * A period as its chip shows it (the Dashboard's hero, the Ledger): a month, whole months
 * (monthsRangeLabel), or the dates (`compact`, the hero: compactRangeLabel and no year in the
 * current year; else in full).
 */
export function periodChipLabel(period: PeriodFilter, compact = false, currentYear = new Date().getFullYear()): string {
  if (period.mode === "month") return monthLabel(period.month);
  const months = wholeMonthsOf(period);
  if (months) return monthsRangeLabel(months.from, months.to, compact ? currentYear : undefined);
  return compact ? compactRangeLabel(period.startDate, period.endDate, currentYear) : `${period.startDate} - ${period.endDate}`;
}

/** What a total shows as while totals are hidden (the header's eye button): no sign, no digits, always the same width. */
export const AMOUNT_MASK = "••••••";

/** `text` (a formatted amount), or the mask while hidden. */
export function maskAmount(text: string, hidden: boolean) {
  return hidden ? AMOUNT_MASK : text;
}
