import { isDebtAutoCategory } from "./category";

/** Which way the money went: what a category is picked for (an expense or an income). */
export type CategorySide = "expense" | "income";

/** A category's latest use on one side: when a row with it was last added or changed. */
export type RecentCategoryUse = { category: string; side: CategorySide; usedAt: string };

/** At most this many recent categories are shown above the full list. */
export const RECENT_CATEGORY_LIMIT = 5;

/** A full list this short is read at a glance: no "Recent" section above it. */
export const RECENT_CATEGORY_MIN_LIST = 7;

/** Booked by the app (transfers, cash debts, debt payments), not picked for an entry. */
const isAppCategory = (name: string) => name === "Debt" || name === "Transfer" || isDebtAutoCategory(name);

/**
 * The categories to show under "Recent" in a category picker: the latest used first (by when the
 * row was added or changed, not its date), only those on `side` (both sides when it is not given),
 * only those the picker offers, at most RECENT_CATEGORY_LIMIT. None when the picker's list is short
 * (fewer than RECENT_CATEGORY_MIN_LIST) or there is no history.
 */
export function recentCategoryChoices(uses: RecentCategoryUse[], available: string[], side?: CategorySide, limit = RECENT_CATEGORY_LIMIT): string[] {
  const offered = new Set(available);
  if (offered.size < RECENT_CATEGORY_MIN_LIST) return [];
  const picked: string[] = [];
  const ordered = uses.filter((use) => !side || use.side === side).sort((a, b) => (a.usedAt < b.usedAt ? 1 : a.usedAt > b.usedAt ? -1 : 0));
  for (const use of ordered) {
    if (picked.length >= limit) break;
    if (!offered.has(use.category) || isAppCategory(use.category) || picked.includes(use.category)) continue;
    picked.push(use.category);
  }
  return picked;
}
