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
  /** Price of one cycle in `currency` (whole VND, or with cents for USD...). */
  amount: number;
  /** "VND", "USD"... (SUBSCRIPTION_CURRENCIES). Other currencies are shown in VND at the user's estimated rate. */
  currency: string;
  /** Words a bank notification of its charge holds ("NETFLIX.COM"); matched without case or marks. */
  merchantKeywords: string[];
  /** Where the plan is managed or cancelled (an http(s) link, manageLinks.ts); "" when none. */
  manageUrl: string;
  /** Its icon (brandIcons.ts): a brand's slug, "monogram" for letters, "" to match by name or link. */
  iconSlug: string;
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
  /**
   * VND the bank really took per unit of the plan's currency at its latest paid renewal (tax and
   * fees included). Worked out from the payments when the list is read (never stored); null or left
   * out while nothing was paid yet, and for VND plans.
   */
  learnedRate?: number | null;
  /** "bill" (electricity, rent...): due on its renewal and reminded until paid (bills.ts). Left out: a subscription. */
  kind?: SubscriptionKind;
  /** Bills: days before the due date the first reminder comes (0–14). */
  remindDays?: number;
  /** Bills: the time of day reminders come, "HH:mm". */
  remindTime?: string;
  /** Bills: "Paid" on a reminder records the expense with the usual amount (off by default: Home asks instead). */
  recordOnPaid?: boolean;
  /** Bills: a due date closed from its reminder whose amount is not recorded yet; Home asks for it. "" or left out: none. */
  paidUnconfirmed?: string;
  createdAt: string;
  updatedAt: string;
};

export type SubscriptionKind = "subscription" | "bill";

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
  /** The plan's currency and price then, when it was not VND (history shows both). */
  currency: string;
  originalAmount: number | null;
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
/** A charge in another currency moves with the exchange rate and card fees: a wider margin. */
export const MATCH_FOREIGN_SHARE = 0.15;
const WEEKS_PER_YEAR = 52;

// ---------------------------------------------------------------------------
// Currencies
// ---------------------------------------------------------------------------

export const SUBSCRIPTION_CURRENCIES = ["VND", "USD", "EUR", "GBP", "SGD", "JPY"];
/** Digits after the point a price is kept with. */
export function currencyDecimals(currency: string) {
  return currency === "VND" || currency === "JPY" ? 0 : 2;
}

/** VND for one unit of each currency, as the user estimates it (offline, nothing is looked up). */
export type Rates = Record<string, number>;

/** A price in VND: itself for VND, at the user's rate otherwise; null when that rate is not set. */
export function toVnd(amount: number, currency: string, rates: Rates) {
  if (currency === "VND") return amount;
  const rate = rates[currency];
  return rate && rate > 0 ? Math.round(amount * rate) : null;
}

const PERCENT = 100;

type Priced = Pick<Subscription, "amount"> & { currency?: string; learnedRate?: number | null };

/**
 * What the bank should really take for one renewal, whole VND: a VND price as it is; a foreign one
 * at the plan's learned rate (its latest real charge, tax and fees included), so a new list price
 * still scales; before any payment, at the rate (the user's own or the fetched one), which leaves
 * tax and fees out: see isProvisional. Null when there is neither a learned rate nor a rate.
 */
export function forecastVnd(subscription: Priced, rates: Rates) {
  const currency = subscription.currency ?? "VND";
  if (currency === "VND") return subscription.amount;
  const learned = subscription.learnedRate;
  if (learned && learned > 0) return Math.round(subscription.amount * learned);
  const rate = rates[currency];
  if (!rate || rate <= 0) return null;
  return Math.round(subscription.amount * rate);
}

/** A foreign plan's VND forecast before its first real charge: at the bare rate, without tax or card fees. */
export function isProvisional(subscription: Pick<Subscription, "currency"> & { learnedRate?: number | null }) {
  return (subscription.currency ?? "VND") !== "VND" && !(subscription.learnedRate && subscription.learnedRate > 0);
}

/**
 * The VND per unit of a foreign plan's currency at its latest paid renewal in that currency (the
 * real charge over the list price then). Null for VND plans and while none was paid.
 */
export function learnedRate(subscription: Pick<Subscription, "uid" | "currency">, payments: SubscriptionPayment[]) {
  const currency = subscription.currency ?? "VND";
  if (currency === "VND") return null;
  const latest = payments
    .filter((item) => item.subscriptionUid === subscription.uid && item.currency === currency && item.amount > 0 && (item.originalAmount ?? 0) > 0)
    .sort((a, b) => compareDates(b.dueDate, a.dueDate) || b.id - a.id)[0];
  return latest ? latest.amount / (latest.originalAmount as number) : null;
}

/** The subscriptions with their learned rates (learnedRate) from these payments. */
export function withLearnedRates<T extends Subscription>(subscriptions: T[], payments: SubscriptionPayment[]): T[] {
  return subscriptions.map((item) => ({ ...item, learnedRate: learnedRate(item, payments) }));
}

/**
 * How far a foreign payment was from the list price at the user's rate, in whole percent (+13 when
 * tax and fees made it 13% more). Null for VND, without the price then, or with no rate.
 */
export function listPriceGap(payment: Pick<SubscriptionPayment, "amount" | "currency" | "originalAmount">, rates: Rates) {
  if (payment.currency === "VND" || !payment.originalAmount || payment.originalAmount <= 0) return null;
  const rate = rates[payment.currency];
  if (!rate || rate <= 0) return null;
  return Math.round((payment.amount / (payment.originalAmount * rate) - 1) * PERCENT);
}

/** A price kept with its currency's digits (12.99 USD, 260000 VND). */
export function roundPrice(amount: number, currency: string) {
  const factor = 10 ** currencyDecimals(currency);
  return Math.round(amount * factor) / factor;
}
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

/**
 * What the counted subscriptions cost: a month and a year, whole VND (other currencies at their
 * forecast, forecastVnd). `unpriced`: counted plans in another currency with no rate and nothing
 * paid yet (left out of the sums).
 */
export function fixedCosts(subscriptions: Subscription[], rates: Rates = {}) {
  let monthly = 0;
  let unpriced = 0;
  for (const item of subscriptions.filter(isCounted)) {
    const vnd = forecastVnd({ ...item, amount: monthlyAmount(item) }, rates);
    if (vnd === null) unpriced += 1;
    else monthly += vnd;
  }
  return { monthly: Math.round(monthly), yearly: Math.round(monthly * MONTHS_PER_YEAR), count: subscriptions.filter(isCounted).length, unpriced };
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
 * A ledger expense that is this renewal: its note holds the subscription's name or one of its
 * merchant words, its amount is within MATCH_AMOUNT_SHARE of the price in VND (MATCH_FOREIGN_SHARE
 * around the forecast for another currency, forecastVnd) and its date within MATCH_DAYS of the renewal. Rows
 * already linked to a renewal (`taken`) are not used twice. The closest in date wins. Null when none,
 * or when a foreign price has no forecast.
 */
export function findRenewalRow(
  subscription: Pick<Subscription, "name" | "amount"> & Partial<Pick<Subscription, "currency" | "merchantKeywords" | "learnedRate" | "kind">>,
  dueDate: string,
  rows: LedgerRow[],
  taken: Set<string>,
  rates: Rates = {}
) {
  const words = [subscription.name, ...(subscription.merchantKeywords ?? [])].map(plainText).filter(Boolean);
  const currency = subscription.currency ?? "VND";
  const price = forecastVnd(subscription, rates);
  if (words.length === 0 || price === null) return null;
  const margin = price * (currency === "VND" ? MATCH_AMOUNT_SHARE : MATCH_FOREIGN_SHARE);
  const anyAmount = subscription.kind === "bill" && !(subscription.amount > 0);
  const matches = rows.filter((row) => {
    if (row.deletedAt || row.amount >= 0 || taken.has(row.uid) || !isDate(row.date)) return false;
    if (Math.abs(daysBetween(dueDate, row.date)) > MATCH_DAYS) return false;
    // A bill whose amount changes every time (left at 0) matches by its words and date only.
    if (!anyAmount && Math.abs(Math.abs(row.amount) - price) > margin) return false;
    const note = plainText(row.note);
    return words.some((word) => note.includes(word));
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
 *
 * With `includeMe: false` (a debt split between other people only), the rest is split between the
 * members without a set amount, the odd dong going to the first of them; `valid` is then also false
 * when something is left over that nobody takes (every member has a set amount, short of the total).
 */
export function splitShares(amount: number, members: Pick<SubscriptionMember, "uid" | "counterpartyUid" | "share">[], options: { includeMe?: boolean } = {}) {
  const includeMe = options.includeMe ?? true;
  const total = Math.max(0, Math.round(amount));
  const fixed = members.filter((member) => member.share !== null && member.share !== undefined);
  const even = members.filter((member) => member.share === null || member.share === undefined);
  const fixedSum = fixed.reduce((sum, member) => sum + Math.max(0, Math.round(member.share ?? 0)), 0);
  const rest = Math.max(0, total - fixedSum);
  const ways = even.length + (includeMe ? 1 : 0);
  const each = ways > 0 ? Math.floor(rest / ways) : 0;
  // Without me, the odd dong go to the first member who takes an even part.
  const oddTo = includeMe ? null : even[0]?.uid ?? null;
  const odd = includeMe ? 0 : rest - each * even.length;
  const shares: MemberShare[] = members.map((member) => ({
    memberUid: member.uid,
    counterpartyUid: member.counterpartyUid,
    amount: member.share === null || member.share === undefined ? each + (member.uid === oddTo ? odd : 0) : Math.max(0, Math.round(member.share))
  }));
  const mine = total - shares.reduce((sum, share) => sum + share.amount, 0);
  return { shares, mine, valid: fixedSum <= total && (includeMe || mine === 0) };
}

/**
 * My part of a month in VND: the forecast price (forecastVnd) less what members pay of it (their
 * even parts follow the price). Null when the plan has no forecast.
 */
export function myMonthlyAmount(
  subscription: Pick<Subscription, "amount" | "cycleCount" | "cycleUnit" | "currency"> & Partial<Pick<Subscription, "learnedRate">>,
  members: Pick<SubscriptionMember, "uid" | "counterpartyUid" | "share">[],
  rates: Rates = {}
) {
  const price = forecastVnd(subscription, rates);
  if (price === null) return null;
  const mine = members.length === 0 ? price : Math.max(0, splitShares(price, members).mine);
  return monthlyAmount({ ...subscription, amount: mine });
}

/** What the counted subscriptions cost me, a month and a year, once members pay their parts. */
export function myFixedCosts(subscriptions: Subscription[], members: SubscriptionMember[], rates: Rates = {}) {
  const monthly = subscriptions
    .filter(isCounted)
    .reduce((sum, item) => sum + (myMonthlyAmount(item, members.filter((member) => member.subscriptionUid === item.uid), rates) ?? 0), 0);
  return { monthly: Math.round(monthly), yearly: Math.round(monthly * MONTHS_PER_YEAR) };
}

/** Which renewal a share debt is for: "12/2026" for months, "2026" for years, the date for weeks. */
export function periodOf(subscription: Pick<Subscription, "cycleUnit">, dueDate: string): { kind: "month" | "year" | "date"; text: string } {
  if (subscription.cycleUnit === "year") return { kind: "year", text: dueDate.slice(6) };
  if (subscription.cycleUnit === "month") return { kind: "month", text: dueDate.slice(3) };
  return { kind: "date", text: dueDate };
}

// ---------------------------------------------------------------------------
// Bank notifications of a charge
// ---------------------------------------------------------------------------

/** What well-known services are called on a bank's card notification. */
const KNOWN_MERCHANTS: { names: string[]; keywords: string[] }[] = [
  { names: ["netflix"], keywords: ["NETFLIX.COM", "NETFLIX"] },
  { names: ["spotify"], keywords: ["SPOTIFY"] },
  { names: ["youtube"], keywords: ["GOOGLE*YOUTUBE", "YOUTUBE"] },
  { names: ["google one", "google drive"], keywords: ["GOOGLE*GOOGLE ONE", "GOOGLE ONE"] },
  { names: ["icloud", "apple music", "apple tv", "apple one", "apple"], keywords: ["APPLE.COM/BILL", "APPLE.COM"] },
  { names: ["chatgpt", "openai"], keywords: ["OPENAI", "CHATGPT"] },
  { names: ["claude", "anthropic"], keywords: ["ANTHROPIC", "CLAUDE.AI"] },
  { names: ["microsoft", "office 365", "xbox"], keywords: ["MICROSOFT", "MSFT"] },
  { names: ["disney"], keywords: ["DISNEY"] },
  { names: ["canva"], keywords: ["CANVA"] },
  { names: ["vieon"], keywords: ["VIEON"] },
  { names: ["fpt play"], keywords: ["FPT PLAY", "FPTPLAY"] },
  { names: ["galaxy play"], keywords: ["GALAXY PLAY"] }
];

/** Suggested merchant words for a subscription's name ("Netflix" -> NETFLIX.COM, NETFLIX); [] when not known. */
export function suggestKeywords(name: string) {
  const plain = plainText(name);
  return KNOWN_MERCHANTS.find((merchant) => merchant.names.some((item) => plain.includes(item)))?.keywords ?? [];
}

/** Merchant words as typed ("NETFLIX.COM, netflix"): trimmed, upper case, each once. */
export function parseKeywords(text: string) {
  return [...new Set(text.split(/[,;\n]/).map((item) => item.trim().toUpperCase()).filter((item) => item.length >= MIN_KEYWORD))];
}

/**
 * The merchant words to look for in bank notifications now: those of active plans whose renewal is
 * within MATCH_DAYS (or already due), each with when it stops being looked for.
 */
export function waitingKeywords(subscriptions: Subscription[], today: string) {
  const words: { keyword: string; subscriptionUid: string; until: string }[] = [];
  for (const item of subscriptions) {
    if (item.status !== "active" || !isDate(item.nextRenewal)) continue;
    if (daysBetween(today, item.nextRenewal) > MATCH_DAYS) continue;
    const until = addDays(compareDates(item.nextRenewal, today) < 0 ? today : item.nextRenewal, MATCH_DAYS);
    for (const keyword of item.merchantKeywords ?? []) words.push({ keyword, subscriptionUid: item.uid, until });
  }
  return words;
}

/** Shorter merchant words would match too much (the notification listener keeps the same rule). */
export const MIN_KEYWORD = 3;

/**
 * Whether a notification's text holds a merchant word: both made plain (no case, no marks, single
 * spaces), then a plain "contains". PayMatchStore.claim (Kotlin) does exactly this, so what the
 * listener passes on is what the app then matches.
 */
export function textHasWord(text: string, word: string) {
  const plainWord = plainText(word);
  return plainWord.length >= MIN_KEYWORD && plainText(text).includes(plainWord);
}

/**
 * The plan a bank notification's charge is for: an active plan near its renewal whose merchant word
 * is in the text. Null when none; never a guess between two plans.
 */
export function matchMerchantText(text: string, subscriptions: Subscription[], today: string) {
  const waiting = waitingKeywords(subscriptions, today).filter((item) => textHasWord(text, item.keyword));
  const uids = [...new Set(waiting.map((item) => item.subscriptionUid))];
  return uids.length === 1 ? subscriptions.find((item) => item.uid === uids[0]) ?? null : null;
}
