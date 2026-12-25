import { Challenge, ChallengeKind, ChallengeProgress, keyToCsvDate } from "../../../domain/challenges";
import { BadgeTier, findBadge, RewardTheme, RewardUnlock } from "../../../domain/rewards";
import { categoryLabel } from "../../../domain/category";
import { t } from "../../../i18n";
import type { IconName } from "../../../shared/components";
import type { ThemeColors } from "../../../theme/types";

/**
 * The medals' metals, the same in every theme so a badge always looks like bronze, silver or
 * gold: a deep shade on light surfaces, a bright one on dark (each reads at 4.5:1 or more on
 * the themes' surfaces and on its own soft tint).
 */
const METALS: Record<BadgeTier, { light: string; dark: string }> = {
  bronze: { light: "#834A20", dark: "#F6C59E" },
  silver: { light: "#535E6B", dark: "#CBD3DD" },
  gold: { light: "#725400", dark: "#F2CB55" }
};

/** How challenges and rewards read and look: names, lines, icons and colours. */

export function kindName(kind: ChallengeKind) {
  switch (kind) {
    case "cap":
      return t("Spending cap");
    case "no_spend":
      return t("No-spend days");
    case "cut_down":
      return t("Cut down");
    default:
      return t("Logging streak");
  }
}

export function kindDescription(kind: ChallengeKind) {
  switch (kind) {
    case "cap":
      return t("Stay under an amount; going over ends it at once.");
    case "no_spend":
      return t("Have a number of days with no spending at all.");
    case "cut_down":
      return t("Spend less than the same number of days before.");
    default:
      return t("Log at least one transaction every day.");
  }
}

export function kindIcon(kind: ChallengeKind): IconName {
  switch (kind) {
    case "cap":
      return "speedometer";
    case "no_spend":
      return "piggy-bank";
    case "cut_down":
      return "trending-down";
    default:
      return "flash";
  }
}

export function tierName(tier: BadgeTier) {
  return tier === "gold" ? t("Gold") : tier === "silver" ? t("Silver") : t("Bronze");
}

/** A tier's metal colour, for its medal, icon and ring. */
export function tierColor(tier: BadgeTier, theme: { dark: boolean }) {
  return METALS[tier][theme.dark ? "dark" : "light"];
}

export function badgeName(kind: ChallengeKind, tier: BadgeTier) {
  return t("{{kind}} · {{tier}}", { kind: kindName(kind), tier: tierName(tier) });
}

/** A reward's name: a badge's, or a theme's. */
export function rewardName(rewardId: string, themes: (RewardTheme & { name: string })[]) {
  const badge = findBadge(rewardId);
  if (badge) return badgeName(badge.kind, badge.tier);
  const theme = themes.find((item) => `theme:${item.id}` === rewardId);
  return theme ? t(theme.name) : rewardId;
}

/** What a locked reward theme asks for. */
export function unlockText(unlock: RewardUnlock) {
  if (unlock.kind === "any") {
    const completions = findBadge(`badge:cap:${unlock.tier}`)?.completions ?? 1;
    return t("Complete {{count}} challenges of one kind to unlock", { count: completions });
  }
  const completions = findBadge(`badge:${unlock.kind}:${unlock.tier}`)?.completions ?? 1;
  return t("Complete {{count}} {{kind}} challenges to unlock", { count: completions, kind: kindName(unlock.kind) });
}

/** "a Spending cap challenge" / "any challenge": what keeps a reward theme. */
export function keepKind(unlock: RewardUnlock) {
  return unlock.kind === "any" ? t("any challenge") : t("a {{kind}} challenge", { kind: kindName(unlock.kind) });
}

/** An open reward theme about to lock again: what keeps it. */
export function keepText(unlock: RewardUnlock, daysLeft: number) {
  return t("Keep it: complete {{what}} within {{count}} days", { what: keepKind(unlock), count: daysLeft });
}

/** A reward theme locked again: one more completion opens it. */
export function relockedText(unlock: RewardUnlock) {
  return t("Locked again: complete {{what}} to unlock it", { what: keepKind(unlock) });
}

const categoryName = (category: string) => categoryLabel(category);

/** What it asks, in a line. `money` formats (and may mask) an amount. */
export function challengeTitle(challenge: Pick<Challenge, "kind" | "category" | "target">, money: (value: number) => string) {
  const { kind, category, target } = challenge;
  if (kind === "cap") return category ? t("At most {{amount}} on {{category}}", { amount: money(target), category: categoryName(category) }) : t("At most {{amount}} in all", { amount: money(target) });
  if (kind === "no_spend")
    return category ? t("{{count}} days without spending on {{category}}", { count: target, category: categoryName(category) }) : t("{{count}} days without spending", { count: target });
  if (kind === "cut_down") return category ? t("{{percent}}% less on {{category}}", { percent: target, category: categoryName(category) }) : t("{{percent}}% less spending", { percent: target });
  return t("Log every day for {{count}} days", { count: target });
}

/** How far along it is, in a line. */
export function progressText(kind: ChallengeKind, progress: ChallengeProgress, money: (value: number) => string) {
  if (kind === "cap" || kind === "cut_down") return t("{{spent}} of {{limit}} spent", { spent: money(progress.spent), limit: money(progress.limit) });
  if (kind === "no_spend") return t("{{days}} of {{goal}} days without spending", { days: progress.days, goal: progress.goalDays });
  return t("{{days}} of {{goal}} days logged", { days: progress.days, goal: progress.goalDays });
}

export function daysLeftText(progress: ChallengeProgress) {
  return progress.daysLeft <= 1 ? t("Ends today") : t("{{count}} days left", { count: progress.daysLeft });
}

/** A finished one: how it ended and when. */
export function endedText(challenge: Challenge) {
  if (challenge.status === "completed") {
    // The day it was won: a streak or no-spend days may finish early; a cap or cut-down on its last day
    // (the app may only see it later). finishedAt is UTC, so its day is never taken past the end.
    const finished = (challenge.finishedAt ?? challenge.endDate).slice(0, 10);
    return t("Completed {{date}}", { date: keyToCsvDate(finished < challenge.endDate ? finished : challenge.endDate) });
  }
  if (challenge.status === "cancelled") return t("Stopped");
  return t("Not completed · ended {{date}}", { date: keyToCsvDate(challenge.endDate) });
}

/** What a finished one ended with, when it was kept. */
export function resultText(challenge: Challenge, money: (value: number) => string) {
  if (challenge.result === null) return "";
  if (challenge.kind === "cap" || challenge.kind === "cut_down") return t("Spent {{amount}}", { amount: money(challenge.result) });
  if (challenge.kind === "no_spend") return t("{{count}} days without spending", { count: challenge.result });
  return t("{{count}} days logged", { count: challenge.result });
}

/** The bar's colour: near or over a limit warns. */
export function progressColor(kind: ChallengeKind, progress: ChallengeProgress, colors: ThemeColors) {
  if (progress.status === "failed") return colors.expense;
  if (kind === "cap" || kind === "cut_down") return progress.ratio > 1 ? colors.expense : progress.ratio >= 0.8 ? colors.warning : colors.accent;
  return colors.accent;
}

/** yyyy-mm-dd as DD/MM. */
const dayMonth = (key: string) => `${key.slice(8, 10)}/${key.slice(5, 7)}`;

/** An event theme open now: until when. */
export function eventOpenText(access: { until: string }) {
  return t("Event theme · until {{date}}", { date: dayMonth(access.until) });
}

/** An event theme open now: how challenges keep it longer, with what they added so far. */
export function eventKeepText(access: { extension: number }) {
  return t("Complete challenges to keep it longer (+{{count}} of {{max}} days so far)", { count: access.extension, max: 28 });
}

/** An event theme outside its window: when it opens. */
export function eventLockedText(access: { opens: string | null; afterEvent: boolean }) {
  if (!access.opens) return t("This event is over");
  return access.afterEvent ? t("Back on {{date}} next year", { date: dayMonth(access.opens) }) : t("Opens on {{date}}", { date: dayMonth(access.opens) });
}

/** The "?" sheet of an event theme. */
export function eventHelpLines() {
  return [
    t("Event themes open for everyone 25 days before their event and stay until it ends."),
    t("Each challenge you complete while one is open keeps it 7 more days after the event, up to 28.")
  ];
}
