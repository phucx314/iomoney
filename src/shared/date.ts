import { isDdMmYyyy } from "../data/csv";
import { PeriodFilter, RecurrenceFrequency } from "../domain/types";

export function csvDateToPickerDate(value: string) {
  if (!isDdMmYyyy(value)) return new Date();
  const [day, month, year] = value.split("/").map(Number);
  return new Date(year, month - 1, day);
}

export function pickerDateToCsvDate(date: Date) {
  return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;
}

/**
 * The date `cycleIndex` cycles after `value`. Months that are too short keep the
 * last day of the month (31/01 + 1 month = 28/02 or 29/02), so a cycle never
 * spills into the next month.
 */
export function addCycleToCsvDate(value: string, frequency: RecurrenceFrequency, cycleIndex: number) {
  const date = csvDateToPickerDate(value);
  if (frequency === "weekly") {
    const next = new Date(date);
    next.setDate(date.getDate() + cycleIndex * 7);
    return pickerDateToCsvDate(next);
  }
  const monthsToAdd = frequency === "monthly" ? cycleIndex : cycleIndex * 12;
  const targetMonthStart = new Date(date.getFullYear(), date.getMonth() + monthsToAdd, 1);
  const lastDay = new Date(targetMonthStart.getFullYear(), targetMonthStart.getMonth() + 1, 0).getDate();
  return pickerDateToCsvDate(new Date(targetMonthStart.getFullYear(), targetMonthStart.getMonth(), Math.min(date.getDate(), lastDay)));
}

/** The first occurrence of a cycle that starts on `startDate` and falls strictly after `afterDate`. */
export function nextOccurrenceAfter(startDate: string, frequency: RecurrenceFrequency, afterDate: string) {
  const after = csvDateToKeyLocal(afterDate);
  for (let index = 1; index < 5000; index += 1) {
    const candidate = addCycleToCsvDate(startDate, frequency, index);
    if (csvDateToKeyLocal(candidate) > after) return candidate;
  }
  return addCycleToCsvDate(afterDate, frequency, 1);
}

/** Today's date on the phone's own clock, as yyyy-mm-dd. Daily "run once" checks use this, never UTC. */
export function localDateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** dd/MM/yyyy to yyyy-mm-dd, for comparing dates as strings. */
export function csvDateToKeyLocal(value: string) {
  const [day, month, year] = value.split("/");
  return `${year}-${month}-${day}`;
}

/** dd/MM/yyyy shown as dd/MM when it is in the same year as `today` (also dd/MM/yyyy). */
export function shortCsvDate(date: string, today: string) {
  return date.slice(6) === today.slice(6) ? date.slice(0, 5) : date;
}

export function daysBetweenCsvDates(fromDate: string, toDate: string) {
  return Math.round((csvDateToPickerDate(toDate).getTime() - csvDateToPickerDate(fromDate).getTime()) / 86_400_000);
}

export function addDaysToCsvDate(value: string, days: number) {
  const date = csvDateToPickerDate(value);
  date.setDate(date.getDate() + days);
  return pickerDateToCsvDate(date);
}

export function currentMonthRange(): PeriodFilter {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return { mode: "range", startDate: pickerDateToCsvDate(start), endDate: pickerDateToCsvDate(end) };
}
