import type { DebtSummary } from "./types";
import { cleanTransferNote } from "./vietqr";

/**
 * Paying someone back by bank transfer from the app: a QR with the amount and the transfer note,
 * and afterwards one question, "Did you transfer?", that records the payment only when answered yes.
 */

/** The transfer note the app starts with: "{name}" is the user's profile name, "{to}" the person paid. */
export const DEFAULT_TRANSFER_NOTE = "{name} tra no";

/** The template filled in and cleaned for banks (see cleanTransferNote). */
export function fillTransferNote(template: string, values: { name: string; to: string }) {
  return cleanTransferNote(template.replace(/\{name\}/gi, values.name.trim()).replace(/\{to\}/gi, values.to.trim()));
}

/**
 * The debt a payment to this person goes to: an open debt where I owe them, the oldest first
 * (by date, then by id). Null when I owe them nothing.
 */
export function debtToPay(debts: DebtSummary[], counterpartyId: number): DebtSummary | null {
  const open = debts.filter((debt) => debt.counterpartyId === counterpartyId && debt.direction === "i_owe_them" && !debt.deletedAt && debt.remainingAmount > 0);
  const key = (date: string) => date.split("/").reverse().join("");
  open.sort((a, b) => key(a.date).localeCompare(key(b.date)) || a.id - b.id);
  return open[0] ?? null;
}

/** The amount a quick pay starts with: a part payment being typed, otherwise what is left of the debt (0: none). */
export function quickPayStartAmount(target: { amount?: number; debt: { remainingAmount: number } | null }) {
  if (target.amount && target.amount > 0) return target.amount;
  return Math.max(0, target.debt?.remainingAmount ?? 0);
}

/** Shorter trips away (a share sheet closed at once, a permission prompt) are not a transfer. */
export const MIN_AWAY_MS = 3000;

/**
 * Whether to ask "Did you transfer?" when the app comes back: only after the user shared, saved or
 * copied in the sheet, left the app for a while, has an amount and a debt to record it on, and was
 * not asked yet in this sheet.
 */
export function shouldAskTransferred(state: { acted: boolean; awayMs: number; asked: boolean; amount: number; debtId: number | null }) {
  return state.acted && !state.asked && state.awayMs >= MIN_AWAY_MS && state.amount > 0 && state.debtId !== null;
}
