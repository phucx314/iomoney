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

/**
 * What settling these debts pays out: what I owe minus what they owe me (one debt: what is left of
 * it). 0 when it evens out or they owe me more, so there is nothing to transfer.
 */
export function settlePayAmount(debts: Pick<DebtSummary, "direction" | "remainingAmount">[]) {
  let net = 0;
  for (const debt of debts) {
    if (debt.remainingAmount <= 0) continue;
    net += debt.direction === "i_owe_them" ? debt.remainingAmount : -debt.remainingAmount;
  }
  return Math.max(0, net);
}

/**
 * What "Transferred" records for a quick pay. Opened from the settle sheet (`settle`), the transfer
 * is the settle itself: it is recorded only as that settle (the same as its Pay button, which then
 * closes), and only for the amount the settle pays; with another amount nothing is recorded, since
 * the settle sheet is still open and its button would pay the debts a second time.
 */
export function quickPayRecording(target: { settle?: { amount: number } | null }, amount: number): "payment" | "settle" | "none" {
  if (!target.settle) return "payment";
  return amount > 0 && amount === target.settle.amount ? "settle" : "none";
}

/**
 * Whether a quick pay gets a pay code (for the bank's notification). Not for a settle: a matched
 * notification records one payment on one debt, which would come on top of the settle.
 */
export function quickPayWantsPayCode(target: { debt: unknown; settle?: unknown }) {
  return Boolean(target.debt) && !target.settle;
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
