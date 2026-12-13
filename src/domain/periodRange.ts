/**
 * "From month A to month B" as a plain date range: no new kind of period, so every query, summary,
 * budget and Ledger path reads it as the date range it is. Months are "yyyy-mm"; dates dd/MM/yyyy.
 */
import { daysInMonth } from "./monthCalendar";
import { PeriodFilter } from "./types";

export type MonthsRange = { from: string; to: string };

/** What the period sheets show for a period: one month, whole months, or any dates. */
export type PeriodPickMode = "month" | "months" | "range";

const pad = (value: number) => String(value).padStart(2, "0");

/** The date range from the first day of `from` to the last day of `to` (swapped when `to` is earlier). */
export function monthsRangePeriod(from: string, to: string): Extract<PeriodFilter, { mode: "range" }> {
  const [first, last] = from <= to ? [from, to] : [to, from];
  const [startYear, startMonth] = first.split("-");
  const [endYear, endMonth] = last.split("-").map(Number);
  return {
    mode: "range",
    startDate: `01/${startMonth}/${startYear}`,
    endDate: `${pad(daysInMonth(endYear, endMonth))}/${pad(endMonth)}/${endYear}`
  };
}

/**
 * The months a range covers when it is exactly whole months (from a 1st to a month's last day), else
 * null: such a range opens the sheets in the months picker and reads as months.
 */
export function wholeMonthsOf(period: PeriodFilter): MonthsRange | null {
  if (period.mode !== "range") return null;
  const start = /^01\/(\d{2})\/(\d{4})$/.exec(period.startDate);
  const end = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(period.endDate);
  if (!start || !end) return null;
  const from = `${start[2]}-${start[1]}`;
  const to = `${end[3]}-${end[2]}`;
  if (from > to || Number(end[1]) !== daysInMonth(Number(end[3]), Number(end[2]))) return null;
  return { from, to };
}

export function periodPickMode(period: PeriodFilter): PeriodPickMode {
  if (period.mode === "month") return "month";
  return wholeMonthsOf(period) ? "months" : "range";
}

/** After one end was changed: the other follows when they cross, so From is never after To. */
export function clampMonths(range: MonthsRange, changed: keyof MonthsRange): MonthsRange {
  if (range.from <= range.to) return range;
  return changed === "from" ? { from: range.from, to: range.from } : { from: range.to, to: range.to };
}

/** The months picker's start from another period: that month, this month for all time, a range's months. */
export function monthsFromPeriod(period: PeriodFilter, thisMonth: string): MonthsRange {
  if (period.mode === "month") return period.month === "all" ? { from: thisMonth, to: thisMonth } : { from: period.month, to: period.month };
  const whole = wholeMonthsOf(period);
  if (whole) return whole;
  const month = (date: string) => `${date.slice(6, 10)}-${date.slice(3, 5)}`;
  return clampMonths({ from: month(period.startDate), to: month(period.endDate) }, "from");
}
