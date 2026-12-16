import { addDays, addMonths, compareDates, daysBetween, isDate, renewalAt, Subscription, SubscriptionKind } from "./subscriptions";

/**
 * Bills (electricity, water, internet, rent...): subscriptions marked as a bill. A bill is due on its
 * next renewal and stays due until it is paid (the renewal is recorded, matched in the ledger or
 * marked paid from a reminder), which moves the next renewal to the next cycle. Reminders come
 * `remindDays` days before, on the day, then every day while it is overdue. Pure functions; dates
 * are dd/MM/yyyy, times "HH:mm" on the phone's own clock.
 */

export type { SubscriptionKind };

export const DEFAULT_REMIND_DAYS = 3;
export const MAX_REMIND_DAYS = 14;
export const DEFAULT_REMIND_TIME = "09:00";
/** Overdue reminders stop after this many days (one a day until then). */
export const MAX_OVERDUE_DAYS = 30;
/** How far ahead reminders are handed to the phone at once. */
export const REMINDER_HORIZON_DAYS = 60;
/** "Remind me later" on a notice. */
export const SNOOZE_HOURS = 3;
/** Notice ids for bills, one per bill (a newer reminder replaces the older one). */
export const BILL_NOTICE_BASE = 100_000;

export type Bill = Pick<Subscription, "id" | "name" | "amount" | "currency" | "status" | "anchorDate" | "nextRenewal" | "cycleCount" | "cycleUnit"> & {
  kind?: SubscriptionKind;
  remindDays?: number;
  remindTime?: string;
};

export function isBill(item: { kind?: SubscriptionKind }) {
  return item.kind === "bill";
}

/** Days before the due date a bill reminds, within 0..MAX_REMIND_DAYS. */
export function cleanRemindDays(value: number | null | undefined) {
  if (value === null || value === undefined || !Number.isFinite(value)) return DEFAULT_REMIND_DAYS;
  return Math.min(MAX_REMIND_DAYS, Math.max(0, Math.round(value)));
}

/** "9:5" → "09:05"; anything else is the default time. */
export function cleanRemindTime(value: string | null | undefined) {
  const match = /^(\d{1,2}):(\d{1,2})$/.exec((value ?? "").trim());
  if (!match) return DEFAULT_REMIND_TIME;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return DEFAULT_REMIND_TIME;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function parts(value: string) {
  const [day, month, year] = value.split("/").map(Number);
  return { day, month, year };
}

/** A due day (1–31) in a month; a day the month does not have is its last day (31 → 30/04, 28/02). */
export function dueDateIn(year: number, month: number, dueDay: number) {
  const day = Math.min(31, Math.max(1, Math.round(dueDay)));
  // addMonths keeps the day, or the month's last day when it has fewer.
  return addMonths(`${String(day).padStart(2, "0")}/01/${year}`, month - 1);
}

/** The first due date on or after `today` for a bill due every month on `dueDay`. */
export function nextDueDate(dueDay: number, today: string) {
  const { month, year } = parts(today);
  const thisMonth = dueDateIn(year, month, dueDay);
  if (compareDates(thisMonth, today) >= 0) return thisMonth;
  return month === 12 ? dueDateIn(year + 1, 1, dueDay) : dueDateIn(year, month + 1, dueDay);
}

/**
 * Where a bill's renewals count from, so a due day the month may lack comes back: the latest date on
 * or before `nextDue` whose month has `dueDay` (31/03 for a bill due on the 31st next due 30/04).
 * Renewals counted from it land on `nextDue` and on the right day after. Monthly bills only; any
 * other cycle counts from `nextDue` itself.
 */
export function billAnchor(dueDay: number, nextDue: string, cycle: Pick<Subscription, "cycleCount" | "cycleUnit">) {
  const day = Math.min(31, Math.max(1, Math.round(dueDay)));
  if (cycle.cycleUnit !== "month" || cycle.cycleCount !== 1 || !isDate(nextDue)) return nextDue;
  for (let back = 0; back < 12; back += 1) {
    const month = addMonths(nextDue, -back);
    const { month: m, year } = parts(month);
    const candidate = `${String(day).padStart(2, "0")}/${String(m).padStart(2, "0")}/${year}`;
    if (isDate(candidate) && compareDates(candidate, nextDue) <= 0) {
      // Counted from it, the renewal `back` months on must be nextDue itself.
      return renewalAt(candidate, cycle, back) === nextDue ? candidate : nextDue;
    }
  }
  return nextDue;
}

/** The day of the month a bill is due on: its anchor's day (the 31st stays the 31st). */
export function billDueDay(bill: Pick<Subscription, "anchorDate" | "nextRenewal">) {
  const from = isDate(bill.anchorDate) ? bill.anchorDate : bill.nextRenewal;
  return isDate(from) ? parts(from).day : 1;
}

/** The moment a reminder on `date` at `time` goes off, in ms on the phone's own clock. */
export function reminderAt(date: string, time: string) {
  const { day, month, year } = parts(date);
  const [hours, minutes] = cleanRemindTime(time).split(":").map(Number);
  return new Date(year, month - 1, day, hours, minutes, 0, 0).getTime();
}

export type BillReminderKind = "before" | "due" | "overdue";

export type BillReminder = {
  billId: number;
  /** The due date this reminder is about. */
  dueDate: string;
  /** The day it goes off. */
  date: string;
  kind: BillReminderKind;
  /** before: days left; overdue: days late; due: 0. */
  days: number;
  at: number;
};

/** Reminders for one due date: N days before, on the day, then daily while overdue. */
function remindersFor(bill: Bill, dueDate: string, overdue: boolean): Omit<BillReminder, "at">[] {
  const days = cleanRemindDays(bill.remindDays);
  const out: Omit<BillReminder, "at">[] = [];
  if (days > 0) out.push({ billId: bill.id, dueDate, date: addDays(dueDate, -days), kind: "before", days });
  out.push({ billId: bill.id, dueDate, date: dueDate, kind: "due", days: 0 });
  if (overdue) for (let late = 1; late <= MAX_OVERDUE_DAYS; late += 1) out.push({ billId: bill.id, dueDate, date: addDays(dueDate, late), kind: "overdue", days: late });
  return out;
}

/**
 * Every reminder of a bill still to go off after `now` and within `horizonDays` of `today`, soonest
 * first: those of the unpaid due date (with the daily overdue ones), then the cycles after it. A bill
 * that is not active (paused, ended...) reminds nothing.
 */
export function billReminders(bill: Bill, today: string, now: number, horizonDays = REMINDER_HORIZON_DAYS): BillReminder[] {
  if (!isBill(bill) || bill.status !== "active" || !isDate(bill.nextRenewal) || !isDate(bill.anchorDate)) return [];
  const until = addDays(today, horizonDays);
  const time = cleanRemindTime(bill.remindTime);
  const dueDates = [bill.nextRenewal];
  for (let index = 1; index < 400; index += 1) {
    const date = renewalAt(bill.anchorDate, bill, index);
    if (compareDates(date, until) > 0) break;
    if (compareDates(date, bill.nextRenewal) > 0) dueDates.push(date);
  }
  return dueDates
    .flatMap((dueDate, index) => remindersFor(bill, dueDate, index === 0))
    .filter((item) => compareDates(item.date, until) <= 0)
    .map((item) => ({ ...item, at: reminderAt(item.date, time) }))
    .filter((item) => item.at > now)
    .sort((a, b) => a.at - b.at || a.billId - b.billId);
}

/** All bills' reminders after `now`, soonest first. */
export function allBillReminders(bills: Bill[], today: string, now: number, horizonDays = REMINDER_HORIZON_DAYS) {
  return bills.flatMap((bill) => billReminders(bill, today, now, horizonDays)).sort((a, b) => a.at - b.at || a.billId - b.billId);
}

export type BillState = { kind: "overdue"; days: number } | { kind: "today" } | { kind: "soon"; days: number } | { kind: "later"; days: number } | { kind: "off" };

/** Where a bill stands today: overdue, due today, due soon (within its reminder days), later, or off. */
export function billState(bill: Bill, today: string): BillState {
  if (!isBill(bill) || bill.status !== "active" || !isDate(bill.nextRenewal)) return { kind: "off" };
  const days = daysBetween(today, bill.nextRenewal);
  if (days < 0) return { kind: "overdue", days: -days };
  if (days === 0) return { kind: "today" };
  return days <= Math.max(cleanRemindDays(bill.remindDays), 1) ? { kind: "soon", days } : { kind: "later", days };
}

/** Bills to show under "Due soon": overdue (most late first), due today, then due soon. */
export function billsDueSoon<T extends Bill>(bills: T[], today: string): { bill: T; state: BillState }[] {
  const rank = (state: BillState) => (state.kind === "overdue" ? 0 : state.kind === "today" ? 1 : 2);
  return bills
    .map((bill) => ({ bill, state: billState(bill, today) }))
    .filter(({ state }) => state.kind === "overdue" || state.kind === "today" || state.kind === "soon")
    .sort((a, b) => rank(a.state) - rank(b.state) || compareDates(a.bill.nextRenewal, b.bill.nextRenewal) || a.bill.name.localeCompare(b.bill.name));
}

/** The phone notice id of a bill: one per bill, so a newer reminder replaces the one before. */
export function billNoticeId(billId: number) {
  return BILL_NOTICE_BASE + billId;
}
