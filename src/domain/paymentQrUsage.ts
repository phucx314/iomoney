import type { PaymentQrCode, PaymentQrUsage } from "./types";

/**
 * How much a person's account is used: favourites come first, accounts no longer used last (and
 * dimmed), the rest in between. Inside each group the user's own order holds, and moving an account
 * never takes it into another group.
 */

/** Anything else (older backups, unknown text) is a normal account. */
export function readPaymentQrUsage(value: unknown): PaymentQrUsage {
  return value === "favourite" || value === "unused" ? value : "normal";
}

export function usageRank(usage: PaymentQrUsage) {
  return usage === "favourite" ? 0 : usage === "unused" ? 2 : 1;
}

/** The same order as the database gives: group, then the user's order, then age. */
export function sortByUsage<T extends Pick<PaymentQrCode, "usage" | "sortOrder" | "id">>(codes: T[]): T[] {
  return [...codes].sort((a, b) => usageRank(a.usage) - usageRank(b.usage) || a.sortOrder - b.sortOrder || a.id - b.id);
}

/** Still in use: not marked as no longer used. */
export function inUse(code: Pick<PaymentQrCode, "usage">) {
  return code.usage !== "unused";
}

/** The account copied as soon as "Pay" opens: the only one in use with a number, else none. */
export function accountToCopy<T extends Pick<PaymentQrCode, "usage" | "accountNumber">>(codes: T[]): T | null {
  const usable = codes.filter((code) => code.accountNumber && inUse(code));
  return usable.length === 1 ? usable[0] : null;
}

/** Rows shown before "Show more": the accounts in use when there are any, so unused ones wait. */
export function firstShown(codes: Pick<PaymentQrCode, "usage">[], most: number) {
  const active = codes.filter(inUse).length;
  return active > 0 ? Math.min(active, most) : most;
}

/**
 * Where an account goes when its usage changes, as the person's new list (ids in order): a new
 * favourite to the top of the favourites, an unused one to the end, back to normal at the top of
 * the normal ones when it was a favourite, else at their end.
 */
export function orderAfterUsage<T extends Pick<PaymentQrCode, "id" | "usage" | "sortOrder">>(codes: T[], id: number, usage: PaymentQrUsage): T[] {
  const moved = codes.find((code) => code.id === id);
  if (!moved) return sortByUsage(codes);
  const changed = { ...moved, usage };
  const rest = sortByUsage(codes.filter((code) => code.id !== id));
  const group = rest.filter((code) => code.usage === usage);
  const atStart = usage === "favourite" || (usage === "normal" && moved.usage === "favourite");
  const before = rest.filter((code) => usageRank(code.usage) < usageRank(usage));
  const after = rest.filter((code) => usageRank(code.usage) > usageRank(usage));
  return [...before, ...(atStart ? [changed, ...group] : [...group, changed]), ...after];
}

/** The list after moving one account a place up (-1) or down (+1); null when it would leave its group. */
export function orderAfterMove<T extends Pick<PaymentQrCode, "id" | "usage" | "sortOrder">>(codes: T[], id: number, step: -1 | 1): T[] | null {
  const order = sortByUsage(codes);
  const index = order.findIndex((code) => code.id === id);
  const target = index + step;
  if (index < 0 || target < 0 || target >= order.length || order[target].usage !== order[index].usage) return null;
  [order[index], order[target]] = [order[target], order[index]];
  return order;
}
