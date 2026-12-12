/**
 * Subscriptions (Netflix, Spotify, iCloud...): what is paid again and again, when it renews next,
 * and how a renewal is settled. Unlike recurring rules (planningRepository), a subscription never
 * writes a ledger row by itself: when a renewal is due the user is asked, unless the ledger already
 * has a matching expense, which is then linked to it. Pure functions; dates are dd/MM/yyyy.
 */

export type SubscriptionCycleUnit = "week" | "month" | "year";

/**
 * active: renews and is charged. trial: free until `trialEnd`, then active. cancelled: will not
 * renew, still usable until `endDate`, then ended. ended: over. paused: kept, but no renewals.
 */
export type SubscriptionStatus = "active" | "trial" | "cancelled" | "ended" | "paused";

export const SUBSCRIPTION_STATUSES: SubscriptionStatus[] = ["active", "trial", "cancelled", "paused", "ended"];
export const SUBSCRIPTION_UNITS: SubscriptionCycleUnit[] = ["week", "month", "year"];

export type Subscription = {
  id: number;
  uid: string;
  name: string;
  /** Price of one cycle, whole VND. */
  amount: number;
  /** Every `cycleCount` units: 1 month, 3 months, 1 year, 2 weeks... */
  cycleCount: number;
  cycleUnit: SubscriptionCycleUnit;
  /**
   * The date renewals count from (the first renewal, or the one the user set last): renewals are
   * this date plus whole cycles, so a renewal on the 31st comes back to the 31st after February.
   */
  anchorDate: string;
  nextRenewal: string;
  account: string;
  category: string;
  note: string;
  startDate: string;
  status: SubscriptionStatus;
  trialEnd: string;
  endDate: string;
  /** When a renewal is paid, each member's part becomes a debt they owe me (on by default). */
  autoDebts: boolean;
  createdAt: string;
  updatedAt: string;
};

/** One renewal that was settled: paid (a ledger row linked to it) or not. */
export type SubscriptionPayment = {
  id: number;
  uid: string;
  subscriptionUid: string;
  /** The renewal date this payment settles. */
  dueDate: string;
  /** The ledger row paying it. */
  transactionUid: string;
  /** What was paid (a positive amount, whole VND). */
  amount: number;
  /** "auto": found in the ledger and linked without asking; "manual": recorded from the prompt. */
  linked: "auto" | "manual";
  createdAt: string;
};

/** The category a new subscription starts with (a default category; the user may pick another). */
export const SUBSCRIPTION_CATEGORY = "Subscriptions";
/** Days before a trial ends when the app starts warning. */
export const TRIAL_WARNING_DAYS = 2;
/** How far a ledger row's amount may be from the price to count as the renewal (10%). */
export const MATCH_AMOUNT_SHARE = 0.1;
/** How many days around the renewal a ledger row may be dated to count as it. */
export const MATCH_DAYS = 3;
const WEEKS_PER_YEAR = 52;
const MONTHS_PER_YEAR = 12;
const DAY_MS = 86_400_000;

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

function parts(value: string) {
  const [day, month, year] = value.split("/").map(Number);
  return { day, month, year };
}

function format(year: number, month: number, day: number) {
  return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`;
}

/** True for a real dd/MM/yyyy date. */
export function isDate(value: string) {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(value)) return false;
  const { day, month, year } = parts(value);
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Days since 1970 (calendar days, no time zone). */
function dayNumber(value: string) {
  const { day, month, year } = parts(value);
  return Math.round(Date.UTC(year, month - 1, day) / DAY_MS);
}

function fromDayNumber(days: number) {
  const date = new Date(days * DAY_MS);
  return format(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

/** `to` minus `from`, in days. */
export function daysBetween(from: string, to: string) {
  return dayNumber(to) - dayNumber(from);
}

export function addDays(value: string, days: number) {
  return fromDayNumber(dayNumber(value) + days);
}

/** A date plus whole months; a day the target month does not have becomes its last day (31/01 + 1 = 28/02 or 29/02). */
export function addMonths(value: string, months: number) {
  const { day, month, year } = parts(value);
  const index = year * MONTHS_PER_YEAR + (month - 1) + months;
  const targetYear = Math.floor(index / MONTHS_PER_YEAR);
  const targetMonth = (index % MONTHS_PER_YEAR) + 1;
  return format(targetYear, targetMonth, Math.min(day, daysInMonth(targetYear, targetMonth)));
}

/** dd/MM/yyyy for a Date on the phone's own clock. */
export function dateOf(date: Date) {
  return format(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

export function compareDates(a: string, b: string) {
  return dayNumber(a) - dayNumber(b);
}

// ---------------------------------------------------------------------------
// Cycles
// ---------------------------------------------------------------------------

type Cycle = Pick<Subscription, "cycleCount" | "cycleUnit">;

function cycleSize(cycle: Cycle) {
  return Math.max(1, Math.round(cycle.cycleCount));
}

/** The renewal `index` cycles after the anchor (index 0 is the anchor itself). Always counted from the anchor, so days never drift. */
export function renewalAt(anchor: string, cycle: Cycle, index: number) {
  const size = cycleSize(cycle) * index;
  if (cycle.cycleUnit === "week") return addDays(anchor, size * 7);
  return addMonths(anchor, cycle.cycleUnit === "year" ? size * MONTHS_PER_YEAR : size);
}

/** The first renewal strictly after `after`. */
export function renewalAfter(anchor: string, cycle: Cycle, after: string) {
  if (compareDates(anchor, after) > 0) return anchor;
  // A close guess first, then step: months have different lengths.
  const perCycle = cycle.cycleUnit === "week" ? 7 * cycleSize(cycle) : cycle.cycleUnit === "month" ? 28 * cycleSize(cycle) : 365 * cycleSize(cycle);
  let index = Math.max(1, Math.floor(daysBetween(anchor, after) / perCycle) - 1);
  while (compareDates(renewalAt(anchor, cycle, index), after) <= 0) index += 1;
  while (index > 1 && compareDates(renewalAt(anchor, cycle, index - 1), after) > 0) index -= 1;
  return renewalAt(anchor, cycle, index);
}

/** The price of one month: a year is shared by 12 months, a week counted 52 times a year. Not rounded. */
export function monthlyAmount(subscription: Pick<Subscription, "amount" | "cycleCount" | "cycleUnit">) {
  const size = cycleSize(subscription);
  if (subscription.cycleUnit === "month") return subscription.amount / size;
  if (subscription.cycleUnit === "year") return subscription.amount / (size * MONTHS_PER_YEAR);
  return (subscription.amount * WEEKS_PER_YEAR) / (MONTHS_PER_YEAR * size);
}

/** Subscriptions that cost money now or soon: active ones and trials (charged when the trial ends). */
export function isCounted(subscription: Pick<Subscription, "status">) {
  return subscription.status === "active" || subscription.status === "trial";
}

/** What the counted subscriptions cost: a month and a year, whole VND. */
export function fixedCosts(subscriptions: Subscription[]) {
  const monthly = subscriptions.filter(isCounted).reduce((sum, item) => sum + monthlyAmount(item), 0);
  return { monthly: Math.round(monthly), yearly: Math.round(monthly * MONTHS_PER_YEAR), count: subscriptions.filter(isCounted).length };
}

// ---------------------------------------------------------------------------
// Life cycle
// ---------------------------------------------------------------------------

/**
 * The status a subscription has on `today`: a cancelled one is ended once its last day passed, a
 * trial is active from the day it ends (its first charge). Null when nothing changes.
 */
export function statusOn(subscription: Pick<Subscription, "status" | "trialEnd" | "endDate">, today: string): SubscriptionStatus | null {
  if (subscription.status === "cancelled" && isDate(subscription.endDate) && compareDates(today, subscription.endDate) > 0) return "ended";
  if (subscription.status === "trial" && isDate(subscription.trialEnd) && compareDates(today, subscription.trialEnd) >= 0) return "active";
  return null;
}

/** A renewal waiting for the user (or a ledger match): an active subscription whose next renewal is today or past. */
export function isDue(subscription: Pick<Subscription, "status" | "nextRenewal">, today: string) {
  return subscription.status === "active" && isDate(subscription.nextRenewal) && compareDates(subscription.nextRenewal, today) <= 0;
}

/** The next renewal once the current one was settled (paid, skipped or matched). */
export function rolledRenewal(subscription: Pick<Subscription, "anchorDate" | "nextRenewal" | "cycleCount" | "cycleUnit">) {
  return renewalAfter(subscription.anchorDate, subscription, subscription.nextRenewal);
}

/** A trial that ends within `days` days (today counts): time to cancel it or let it run. */
export function trialEndingSoon(subscription: Pick<Subscription, "status" | "trialEnd">, today: string, days = TRIAL_WARNING_DAYS) {
  if (subscription.status !== "trial" || !isDate(subscription.trialEnd)) return false;
  const left = daysBetween(today, subscription.trialEnd);
  return left >= 0 && left <= days;
}

export type RenewalInfo =
  | { kind: "renews"; days: number; date: string }
  | { kind: "trialEnds"; days: number; date: string }
  | { kind: "usableUntil"; date: string }
  | { kind: "paused" }
  | { kind: "ended" };

/** What a row says about the next date that matters. */
export function renewalInfo(subscription: Subscription, today: string): RenewalInfo {
  if (subscription.status === "trial") return { kind: "trialEnds", days: daysBetween(today, subscription.trialEnd), date: subscription.trialEnd };
  if (subscription.status === "cancelled") return { kind: "usableUntil", date: subscription.endDate };
  if (subscription.status === "paused") return { kind: "paused" };
  if (subscription.status === "ended") return { kind: "ended" };
  return { kind: "renews", days: daysBetween(today, subscription.nextRenewal), date: subscription.nextRenewal };
}

/** The date a row is sorted by: the next renewal, the trial's end, the last usable day; paused and ended last. */
export function sortDate(subscription: Subscription) {
  if (subscription.status === "trial") return subscription.trialEnd;
  if (subscription.status === "cancelled") return subscription.endDate;
  return subscription.nextRenewal;
}

const STATUS_ORDER: Record<SubscriptionStatus, number> = { active: 0, trial: 0, cancelled: 0, paused: 1, ended: 2 };

/** Soonest date first; paused, then ended, at the end. */
export function sortSubscriptions(subscriptions: Subscription[]) {
  return [...subscriptions].sort((a, b) => {
    const group = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    if (group !== 0) return group;
    const da = sortDate(a);
    const db = sortDate(b);
    if (isDate(da) && isDate(db)) return compareDates(da, db) || a.name.localeCompare(b.name);
    return a.name.localeCompare(b.name);
  });
}

/** The counted subscription that renews (or ends its trial) first, for the Home card; null when none. */
export function nextUp(subscriptions: Subscription[], today: string) {
  return sortSubscriptions(subscriptions.filter(isCounted)).find((item) => compareDates(sortDate(item), today) >= 0) ?? null;
}

// ---------------------------------------------------------------------------
// Matching the ledger
// ---------------------------------------------------------------------------

/** Lower case, without Vietnamese marks, single spaces: "Netflix " and "NETFLIX.COM" compare alike. */
export function plainText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export type LedgerRow = { uid: string; note: string; amount: number; date: string; deletedAt?: string | null };

/**
 * A ledger expense that is this renewal: its note holds the subscription's name, its amount is
 * within MATCH_AMOUNT_SHARE of the price and its date within MATCH_DAYS of the renewal. Rows already
 * linked to a renewal (`taken`) are not used twice. The closest in date wins. Null when none.
 */
export function findRenewalRow(subscription: Pick<Subscription, "name" | "amount">, dueDate: string, rows: LedgerRow[], taken: Set<string>) {
  const name = plainText(subscription.name);
  if (!name) return null;
  const matches = rows.filter((row) => {
    if (row.deletedAt || row.amount >= 0 || taken.has(row.uid) || !isDate(row.date)) return false;
    if (Math.abs(daysBetween(dueDate, row.date)) > MATCH_DAYS) return false;
    if (Math.abs(Math.abs(row.amount) - subscription.amount) > subscription.amount * MATCH_AMOUNT_SHARE) return false;
    return plainText(row.note).includes(name);
  });
  matches.sort((a, b) => Math.abs(daysBetween(dueDate, a.date)) - Math.abs(daysBetween(dueDate, b.date)));
  return matches[0] ?? null;
}

// ---------------------------------------------------------------------------
// History
// ---------------------------------------------------------------------------

/** Payments latest first, the total paid, and a price rise when the latest payment is above the one before. */
export function paymentHistory(payments: SubscriptionPayment[]) {
  const sorted = [...payments].sort((a, b) => compareDates(b.dueDate, a.dueDate) || b.id - a.id);
  const total = sorted.reduce((sum, item) => sum + item.amount, 0);
  const [latest, previous] = sorted;
  const rise = latest && previous && latest.amount > previous.amount ? { from: previous.amount, to: latest.amount } : null;
  return { payments: sorted, total, rise };
}

// ---------------------------------------------------------------------------
// Sharing a subscription
// ---------------------------------------------------------------------------

/** Someone who shares a subscription: their part is split evenly (`share` null) or a set amount. */
export type SubscriptionMember = {
  id: number;
  uid: string;
  subscriptionUid: string;
  /** The person in the contact book. */
  counterpartyUid: string;
  /** A set amount per renewal, whole VND; null: an even split with the others and me. */
  share: number | null;
  createdAt: string;
};

export type MemberShare = { memberUid: string; counterpartyUid: string; amount: number };

/**
 * Who pays what of one renewal of `amount`: members with a set amount pay it; the rest is split
 * evenly between the other members and me, in whole dong, any odd dong left to me. `mine` is what
 * is left for me; `valid` is false when the set amounts are more than the renewal.
 */
export function splitShares(amount: number, members: Pick<SubscriptionMember, "uid" | "counterpartyUid" | "share">[]) {
  const total = Math.max(0, Math.round(amount));
  const fixed = members.filter((member) => member.share !== null && member.share !== undefined);
  const even = members.filter((member) => member.share === null || member.share === undefined);
  const fixedSum = fixed.reduce((sum, member) => sum + Math.max(0, Math.round(member.share ?? 0)), 0);
  const rest = Math.max(0, total - fixedSum);
  const each = Math.floor(rest / (even.length + 1));
  const shares: MemberShare[] = members.map((member) => ({
    memberUid: member.uid,
    counterpartyUid: member.counterpartyUid,
    amount: member.share === null || member.share === undefined ? each : Math.max(0, Math.round(member.share))
  }));
  const mine = total - shares.reduce((sum, share) => sum + share.amount, 0);
  return { shares, mine, valid: fixedSum <= total };
}

/** My part of a month: the monthly price less what members pay of it (their even parts follow the price). */
export function myMonthlyAmount(subscription: Pick<Subscription, "amount" | "cycleCount" | "cycleUnit">, members: Pick<SubscriptionMember, "uid" | "counterpartyUid" | "share">[]) {
  if (members.length === 0) return monthlyAmount(subscription);
  const { mine } = splitShares(subscription.amount, members);
  return monthlyAmount({ ...subscription, amount: Math.max(0, mine) });
}

/** What the counted subscriptions cost me, a month and a year, once members pay their parts. */
export function myFixedCosts(subscriptions: Subscription[], members: SubscriptionMember[]) {
  const monthly = subscriptions
    .filter(isCounted)
    .reduce((sum, item) => sum + myMonthlyAmount(item, members.filter((member) => member.subscriptionUid === item.uid)), 0);
  return { monthly: Math.round(monthly), yearly: Math.round(monthly * MONTHS_PER_YEAR) };
}

/** Which renewal a share debt is for: "12/2026" for months, "2026" for years, the date for weeks. */
export function periodOf(subscription: Pick<Subscription, "cycleUnit">, dueDate: string): { kind: "month" | "year" | "date"; text: string } {
  if (subscription.cycleUnit === "year") return { kind: "year", text: dueDate.slice(6) };
  if (subscription.cycleUnit === "month") return { kind: "month", text: dueDate.slice(3) };
  return { kind: "date", text: dueDate };
}
