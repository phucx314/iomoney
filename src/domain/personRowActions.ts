import { netOwedBy } from "./people";
import { DebtDirection, DebtSummary } from "./types";

/** The Debts screen's filters that decide which debts show. */
export type DebtListFilters = {
  status: "active" | "completed" | "all" | "uncertain";
  direction: "all" | DebtDirection;
  /** The search text as typed. */
  query: string;
};

/** Whether a debt shows on the Debts screen under these filters. */
export function debtShown(debt: DebtSummary, { status, direction, query }: DebtListFilters) {
  const cleanQuery = query.trim().toLowerCase();
  const statusMatch =
    status === "all" ||
    (status === "active" && debt.status !== "settled") ||
    (status === "completed" && debt.status === "settled") ||
    (status === "uncertain" && Boolean(debt.amountUncertain));
  const directionMatch = direction === "all" || debt.direction === direction;
  const queryMatch =
    !cleanQuery ||
    debt.counterpartyName.toLowerCase().includes(cleanQuery) ||
    debt.note.toLowerCase().includes(cleanQuery) ||
    debt.status.toLowerCase().includes(cleanQuery);
  return statusMatch && directionMatch && queryMatch;
}

/**
 * What a person's row on the Debts screen (its main pill and its "⋯" sheet) acts on: exactly the
 * open debts that row shows under the current filters (direction, status, search), never one the
 * filters hide. Without filters the row shows every open debt, so this is the person's whole
 * picture. Pure.
 */
export type PersonRowScope = {
  /** The row's open debts: what settling covers. */
  openDebts: DebtSummary[];
  /** Remind: they owe more than I owe them, over these debts (so one they owe me is shown). */
  canRemind: boolean;
  /** Their account or QR: one of these debts is mine to pay. */
  canPay: boolean;
  /** The settle action's wording: "collect" all owed to me, "pay" all mine, "settle" a mix; null when nothing is open. */
  settle: "collect" | "pay" | "settle" | null;
};

/** `shown`: the debts in the person's row (already filtered). */
export function personRowScope(shown: DebtSummary[]): PersonRowScope {
  const openDebts = shown.filter((debt) => !debt.deletedAt && debt.remainingAmount > 0);
  const owedToMe = openDebts.some((debt) => debt.direction === "they_owe_me");
  const mine = openDebts.some((debt) => debt.direction === "i_owe_them");
  return {
    openDebts,
    canRemind: owedToMe && netOwedBy(openDebts).net > 0,
    canPay: mine,
    settle: openDebts.length === 0 ? null : !mine ? "collect" : !owedToMe ? "pay" : "settle"
  };
}
