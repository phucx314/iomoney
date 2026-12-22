import { CHALLENGE_KINDS, ChallengeKind } from "./challenges";

/**
 * What challenges earn. Pure; the unlocked ones are kept in the rewards_unlocked table and are
 * never taken back (a challenge edited afterwards, a backup restored, a theme's rule changed).
 *
 * - Badges: one per challenge kind and tier, earned by completing that kind 1, 3 and 5 times.
 * - Reward themes: a theme whose definition has `unlockedBy` stays locked in the picker until its
 *   badge is earned. No theme is locked today; the mechanism is here for the reward-only themes.
 */

export type BadgeTier = "bronze" | "silver" | "gold";

export const BADGE_TIERS: { tier: BadgeTier; completions: number }[] = [
  { tier: "bronze", completions: 1 },
  { tier: "silver", completions: 3 },
  { tier: "gold", completions: 5 }
];

/** A badge a reward theme asks for. */
export type RewardUnlock = { kind: ChallengeKind; tier: BadgeTier };

export type Badge = RewardUnlock & { id: string; completions: number };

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

/** Whether a theme cannot be picked yet. A theme without `unlockedBy` is never locked. */
export function isThemeLocked(theme: RewardTheme, unlocked: ReadonlySet<string>) {
  if (!theme.unlockedBy) return false;
  return !unlocked.has(themeRewardId(theme.id)) && !unlocked.has(badgeRewardId(theme.unlockedBy.kind, theme.unlockedBy.tier));
}

/**
 * Every reward the completions earn: the badges, then the reward themes whose badge is among
 * them (or already unlocked). `completed` counts completed challenges by kind.
 */
export function earnedRewards(completed: Partial<Record<ChallengeKind, number>>, themes: RewardTheme[], unlocked: ReadonlySet<string> = new Set()) {
  const badges = BADGES.filter((badge) => (completed[badge.kind] ?? 0) >= badge.completions).map((badge) => badge.id);
  const have = new Set([...unlocked, ...badges]);
  const themeIds = themes
    .filter((theme) => theme.unlockedBy && have.has(badgeRewardId(theme.unlockedBy.kind, theme.unlockedBy.tier)))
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
