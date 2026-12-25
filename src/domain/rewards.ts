import { addDaysToKey, Challenge, CHALLENGE_KINDS, ChallengeKind, daysBetweenKeys } from "./challenges";
import { EventAccess, eventAccess, themeEvent } from "./themeEvents";

/**
 * What challenges earn. Pure; the unlocked ones are kept in the rewards_unlocked table and are
 * never taken back (a challenge edited afterwards, a backup restored, a theme's rule changed).
 *
 * - Badges: one per challenge kind and tier, earned by completing that kind 1, 3 and 5 times.
 *   A badge is for good.
 * - Reward themes: a theme whose definition has `unlockedBy` can be picked once its badge is
 *   earned, and stays so while it is kept up: a challenge of its kind completed in the last
 *   KEEP_DAYS days (themeAccess). Not kept, it locks again until one more is completed.
 * - Event themes (domain/themeEvents.ts) open around their event for everyone.
 * - Every other theme (the default and Jungle) is always open.
 */

export type BadgeTier = "bronze" | "silver" | "gold";

export const BADGE_TIERS: { tier: BadgeTier; completions: number }[] = [
  { tier: "bronze", completions: 1 },
  { tier: "silver", completions: 3 },
  { tier: "gold", completions: 5 }
];

/** A badge a reward theme asks for: of one kind, or ("any") of any kind at that tier. */
export type RewardUnlock = { kind: ChallengeKind | "any"; tier: BadgeTier };

export type Badge = { kind: ChallengeKind; tier: BadgeTier; id: string; completions: number };

export function badgeRewardId(kind: ChallengeKind, tier: BadgeTier) {
  return `badge:${kind}:${tier}`;
}

export function themeRewardId(themeId: string) {
  return `theme:${themeId}`;
}

/** Every badge, by kind then tier. */
export const BADGES: Badge[] = CHALLENGE_KINDS.flatMap((kind) =>
  BADGE_TIERS.map(({ tier, completions }) => ({ id: badgeRewardId(kind, tier), kind, tier, completions }))
);

export function findBadge(id: string) {
  return BADGES.find((badge) => badge.id === id) ?? null;
}

/** A theme as the rewards see it. */
export type RewardTheme = { id: string; unlockedBy?: RewardUnlock };

/** The badges that open a theme: its kind's at its tier, or every kind's for "any". */
function badgesFor(unlock: RewardUnlock) {
  return BADGES.filter((badge) => badge.tier === unlock.tier && (unlock.kind === "any" || badge.kind === unlock.kind)).map((badge) => badge.id);
}

/** Whether a theme's badge was ever earned (or the theme itself unlocked, before it was kept up). For good. */
export function isThemeEarned(theme: RewardTheme, unlocked: ReadonlySet<string>) {
  if (!theme.unlockedBy) return true;
  return unlocked.has(themeRewardId(theme.id)) || badgesFor(theme.unlockedBy).some((id) => unlocked.has(id));
}

/** Whether a theme's badge is not earned yet (see themeAccess for whether it can be picked now). */
export function isThemeLocked(theme: RewardTheme, unlocked: ReadonlySet<string>) {
  return !isThemeEarned(theme, unlocked);
}

// ---------------------------------------------------------------------------
// Keeping a reward theme: a challenge of its kind in the last 30 days
// ---------------------------------------------------------------------------

/** A reward theme stays open this many days after the last completion of its kind (or its badge). */
export const KEEP_DAYS = 30;
/** From this many days before it locks again, the picker and Home say so. */
export const KEEP_WARN_DAYS = 7;

/** A completed challenge, on the day it was completed (yyyy-mm-dd). */
export type Completion = { kind: ChallengeKind; day: string };
/** An unlocked reward and the day it was unlocked (yyyy-mm-dd). */
export type UnlockedReward = { id: string; day: string };

export type ThemeAccess =
  /** Always open (no badge asked). */
  | { state: "open" }
  /** Its badge is not earned yet. */
  | { state: "locked" }
  /** Earned and kept up: open until `until` (the first day it is locked again), `daysLeft` from today. */
  | { state: "unlocked"; until: string; daysLeft: number; atRisk: boolean }
  /** Earned, but no challenge of its kind in the last KEEP_DAYS days: one more opens it again. */
  | { state: "relocked"; since: string }
  /** An event theme: open around its event, or locked until its next window (themeEvents.ts). */
  | EventAccess;

/** Whether the theme can be picked now. */
export function canUseTheme(access: ThemeAccess) {
  return access.state === "open" || access.state === "unlocked" || access.state === "event";
}

/** yyyy-mm-dd of an ISO time on the phone's own clock. */
function localDay(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/**
 * Completed challenges and their day: when they were completed (finishedAt, on the phone's clock),
 * or their last day when that is missing. Only from what is stored, so a restored backup gives the
 * same days.
 */
export function completionsOf(challenges: Pick<Challenge, "kind" | "status" | "finishedAt" | "endDate">[]): Completion[] {
  return challenges
    .filter((challenge) => challenge.status === "completed")
    .map((challenge) => ({ kind: challenge.kind, day: (challenge.finishedAt && localDay(challenge.finishedAt)) || challenge.endDate }));
}

/** Rewards with their unlock day (unlocked_at, on the phone's clock). */
export function unlockedRewardsOf(rows: { rewardId: string; unlockedAt: string }[]): UnlockedReward[] {
  return rows.map((row) => ({ id: row.rewardId, day: localDay(row.unlockedAt) })).filter((row) => row.day);
}

/**
 * Whether a theme can be picked on `today`, and until when. Worked out from the stored completions
 * and badges only (nothing "locked" is stored): a backup restored gives the same answer.
 *
 * Its clock starts at its badge (the first unlock) and again at every completion of its kind (any
 * kind for an "any" theme). It stays open KEEP_DAYS days from the latest of them; from then it is
 * locked again until one more completion. Badges are never taken back, only the theme's use.
 */
export function themeAccess(theme: RewardTheme, completions: Completion[], rewards: UnlockedReward[], today: string): ThemeAccess {
  const event = themeEvent(theme.id);
  if (event) return eventAccess(event, completions.map((completion) => completion.day), today);
  const unlock = theme.unlockedBy;
  if (!unlock) return { state: "open" };
  const badgeIds = badgesFor(unlock);
  const have = new Set(rewards.map((reward) => reward.id));
  const counts: Partial<Record<ChallengeKind, number>> = {};
  for (const completion of completions) counts[completion.kind] = (counts[completion.kind] ?? 0) + 1;
  const earnedByCount = BADGES.some((badge) => badgeIds.includes(badge.id) && (counts[badge.kind] ?? 0) >= badge.completions);
  if (!earnedByCount && !isThemeEarned(theme, have)) return { state: "locked" };
  // The latest day that keeps it: a completion of its kind, or one of its badges' unlock days.
  const days = [
    ...completions.filter((completion) => unlock.kind === "any" || completion.kind === unlock.kind).map((completion) => completion.day),
    ...rewards.filter((reward) => badgeIds.includes(reward.id)).map((reward) => reward.day)
  ].filter((day) => day && day <= today);
  const latest = days.sort().pop();
  if (!latest) return { state: "relocked", since: today };
  const until = addDaysToKey(latest, KEEP_DAYS);
  const daysLeft = daysBetweenKeys(today, until);
  if (daysLeft <= 0) return { state: "relocked", since: until };
  return { state: "unlocked", until, daysLeft, atRisk: daysLeft <= KEEP_WARN_DAYS };
}

/** Where a theme that can no longer be picked falls back to: the default look (always open). */
export const FALLBACK_THEME_ID = "classic";

/**
 * The theme to show: the one chosen while it can be picked, otherwise the fallback. A theme with
 * no known access (not a theme any more, or not read yet) is left alone: the theme registry
 * already falls back for an unknown id, so nothing is blank.
 */
export function themeToUse(themeId: string, access: Record<string, ThemeAccess> | null | undefined) {
  const found = access?.[themeId];
  return !found || canUseTheme(found) ? themeId : FALLBACK_THEME_ID;
}

/** Every theme's access, by id. */
export function themeAccessMap(themes: RewardTheme[], completions: Completion[], rewards: UnlockedReward[], today: string) {
  const map: Record<string, ThemeAccess> = {};
  for (const theme of themes) map[theme.id] = themeAccess(theme, completions, rewards, today);
  return map;
}

/**
 * Reward themes that a run's new completions opened again (locked again before them, open after):
 * the "Unlocked again" moment.
 */
export function reopenedThemes(themes: RewardTheme[], before: Completion[], after: Completion[], rewards: UnlockedReward[], today: string) {
  return themes
    .filter((theme) => theme.unlockedBy)
    .filter((theme) => themeAccess(theme, before, rewards, today).state === "relocked" && canUseTheme(themeAccess(theme, after, rewards, today)))
    .map((theme) => theme.id);
}

/**
 * Every reward the completions earn: the badges, then the reward themes whose badge is among
 * them (or already unlocked). `completed` counts completed challenges by kind.
 */
export function earnedRewards(completed: Partial<Record<ChallengeKind, number>>, themes: RewardTheme[], unlocked: ReadonlySet<string> = new Set()) {
  const badges = BADGES.filter((badge) => (completed[badge.kind] ?? 0) >= badge.completions).map((badge) => badge.id);
  const have = new Set([...unlocked, ...badges]);
  const themeIds = themes
    .filter((theme) => theme.unlockedBy && badgesFor(theme.unlockedBy).some((id) => have.has(id)))
    .map((theme) => themeRewardId(theme.id));
  return [...badges, ...themeIds];
}

/** The earned rewards that are not unlocked yet, in the order earned. */
export function newRewards(earned: string[], unlocked: ReadonlySet<string>) {
  return earned.filter((id, index) => !unlocked.has(id) && earned.indexOf(id) === index);
}

/** The next badge of a kind and how many more completions it needs, or null once gold is earned. */
export function nextBadge(kind: ChallengeKind, completedCount: number) {
  const next = BADGE_TIERS.find((tier) => completedCount < tier.completions);
  return next ? { tier: next.tier, more: next.completions - completedCount } : null;
}
