import { dateOf, RenewalInfo, Subscription, SubscriptionCycleUnit, SubscriptionStatus } from "../../../domain/subscriptions";
import { t } from "../../../i18n";
import { currencyDecimals, forecastVnd, isProvisional, Rates } from "../../../domain/subscriptions";
import { formatNumber, formatVnd } from "../../../shared/format";
import type { ThemeTokens } from "../../../theme";

/** "/ month", "/ 3 months", "/ year"... after a price. */
export function cycleText(subscription: Pick<Subscription, "cycleCount" | "cycleUnit">) {
  const count = Math.max(1, Math.round(subscription.cycleCount));
  if (count === 1) return subscription.cycleUnit === "week" ? t("/ week") : subscription.cycleUnit === "year" ? t("/ year") : t("/ month");
  if (subscription.cycleUnit === "week") return t("/ {{count}} weeks", { count });
  if (subscription.cycleUnit === "year") return t("/ {{count}} years", { count });
  return t("/ {{count}} months", { count });
}

/** "every month", "every 3 months"... in a sentence. */
export function everyText(subscription: Pick<Subscription, "cycleCount" | "cycleUnit">) {
  const count = Math.max(1, Math.round(subscription.cycleCount));
  if (count === 1) return subscription.cycleUnit === "week" ? t("every week") : subscription.cycleUnit === "year" ? t("every year") : t("every month");
  if (subscription.cycleUnit === "week") return t("every {{count}} weeks", { count });
  if (subscription.cycleUnit === "year") return t("every {{count}} years", { count });
  return t("every {{count}} months", { count });
}

/** A price in its currency: "260.000đ", "12,99 USD" (always its digits after the point). */
export function formatPrice(amount: number, currency = "VND") {
  if (currency === "VND") return formatVnd(amount);
  const digits = currencyDecimals(currency);
  const [whole, fraction] = Math.abs(amount).toFixed(digits).split(".");
  const grouped = formatNumber(Number(whole));
  const point = formatNumber(1.5).includes(",") ? "," : ".";
  return `${amount < 0 ? "-" : ""}${grouped}${fraction ? point + fraction : ""} ${currency}`;
}

/** "260.000đ / month", "12,99 USD / month". */
export function priceText(subscription: Pick<Subscription, "amount" | "cycleCount" | "cycleUnit"> & { currency?: string; kind?: Subscription["kind"] }) {
  // A bill whose amount changes every time (left at 0).
  if (subscription.kind === "bill" && !(subscription.amount > 0)) return `${t("Amount varies")} ${cycleText(subscription)}`;
  return `${formatPrice(subscription.amount, subscription.currency ?? "VND")} ${cycleText(subscription)}`;
}

/**
 * "≈ 331.000đ" for a price in another currency: its forecast (forecastVnd). Before the plan's first
 * real charge it is only the price at the rate, so it says so ("estimate, before tax and fees")
 * unless `short` (a list row). "" for VND; "no rate set" with neither a learned rate nor a rate.
 */
export function vndEstimate(subscription: Pick<Subscription, "amount" | "currency"> & Partial<Pick<Subscription, "learnedRate">>, rates: Rates, short = false) {
  if ((subscription.currency ?? "VND") === "VND") return "";
  const vnd = forecastVnd(subscription, rates);
  if (vnd === null) return t("no rate set");
  return isProvisional(subscription) && !short ? t("≈ {{amount}} · estimate, before tax and fees", { amount: formatVnd(vnd) }) : `≈ ${formatVnd(vnd)}`;
}

export function unitLabel(unit: SubscriptionCycleUnit) {
  return unit === "week" ? t("Week") : unit === "year" ? t("Year") : t("Month");
}

export function statusLabel(status: SubscriptionStatus) {
  if (status === "trial") return t("Trial");
  if (status === "cancelled") return t("Not renewing");
  if (status === "paused") return t("Paused");
  if (status === "ended") return t("Ended");
  return t("In use");
}

/**
 * A status pill's text and background, from the status roles (not money in / out): in use positive,
 * trial warning, not renewing negative, paused and ended neutral.
 */
export function statusTone(status: SubscriptionStatus, colors: ThemeTokens["colors"]) {
  if (status === "active") return { color: colors.income, background: colors.incomeSoft };
  if (status === "trial") return { color: colors.warning, background: colors.warningSoft };
  if (status === "cancelled") return { color: colors.dangerText, background: colors.dangerSoft };
  return { color: colors.neutral, background: colors.neutralSoft };
}

/** dd/MM in today's year; the whole dd/MM/yyyy in any other, so 16/11 is never a guess. */
export function dateText(date: string, today = dateOf(new Date())) {
  return date.slice(6) === today.slice(6) ? date.slice(0, 5) : date;
}

/** "Renews in 3 days", "Trial ends tomorrow", "Usable until 31/12" (with the year when it is another year)... */
export function renewalText(info: RenewalInfo, today = dateOf(new Date())) {
  if (info.kind === "renews") {
    if (info.days < 0) return t("Renewed on {{date}}: not settled yet", { date: dateText(info.date, today) });
    if (info.days === 0) return t("Renews today");
    if (info.days === 1) return t("Renews tomorrow");
    return t("Renews in {{count}} days", { count: info.days });
  }
  if (info.kind === "trialEnds") {
    if (info.days <= 0) return t("Trial ends today");
    if (info.days === 1) return t("Trial ends tomorrow");
    return t("Trial ends in {{count}} days", { count: info.days });
  }
  if (info.kind === "usableUntil") return t("Usable until {{date}}", { date: dateText(info.date, today) });
  if (info.kind === "paused") return t("Paused: no renewals");
  return t("Ended");
}

/** Within this many days, a renewal or a trial's end stands out in its row. */
export const SOON_DAYS = 7;

/**
 * How much a row's date line stands out: "now" for a renewal or a trial's end today or tomorrow,
 * "soon" within SOON_DAYS, null otherwise. A renewal already past (waiting for an answer) is null:
 * it has its own treatment.
 */
export function renewalUrgency(info: RenewalInfo): "now" | "soon" | null {
  if (info.kind !== "renews" && info.kind !== "trialEnds") return null;
  if (info.kind === "renews" && info.days < 0) return null;
  if (info.days <= 1) return "now";
  return info.days <= SOON_DAYS ? "soon" : null;
}

/** The due question: "Netflix renewed today for 260.000đ. Was it charged?" */
export function dueQuestion(subscription: Pick<Subscription, "name" | "nextRenewal"> & { currency?: string }, amount: number, today: string) {
  const price = formatPrice(amount, subscription.currency ?? "VND");
  return subscription.nextRenewal === today
    ? t("{{name}} renews today for {{amount}}. Was it charged?", { name: subscription.name, amount: price })
    : t("{{name}} renewed on {{date}} for {{amount}}. Was it charged?", { name: subscription.name, date: subscription.nextRenewal, amount: price });
}
