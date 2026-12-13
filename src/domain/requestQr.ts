import { netOwedBy } from "./people";
import type { DebtSummary, MyAccount, PaymentQrCode } from "./types";
import { buildVietQrWithAmount, cleanTransferNote, quickPayAccount } from "./vietqr";

/**
 * Asking to be paid back: a VietQR for one of the user's own accounts, with the amount owed and a
 * transfer note in it, for the person who owes to scan in their bank app. Nothing leaves the phone
 * but the picture the user shares.
 */

/** The transfer note a request starts with: "{to}" is the person who pays. Cleaned for banks. */
export const REQUEST_NOTE_TEMPLATE = "Tra no {to}";

export function requestNote(personName: string) {
  return cleanTransferNote(REQUEST_NOTE_TEMPLATE.replace("{to}", personName.trim()));
}

/** A typed or computed amount as a bank takes it: whole dong, never below 0. */
export function wholeAmount(amount: number) {
  return Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
}

/** What is left of one debt they owe me (after any part payments); 0 when it is not theirs to pay. */
export function debtRequestAmount(debt: Pick<DebtSummary, "direction" | "remainingAmount" | "deletedAt">) {
  if (debt.deletedAt || debt.direction !== "they_owe_me") return 0;
  return wholeAmount(debt.remainingAmount);
}

/** What a person owes me over all their debts, less what I owe them (0 when I owe them as much or more). */
export function personRequestAmount(debts: DebtSummary[]) {
  return wholeAmount(netOwedBy(debts).net);
}

/** The bank account a QR can be made for (a VietQR, or a typed account of a known bank), or null. */
export function canRequestInto(account: Pick<MyAccount, "payload" | "bankId" | "accountNumber">) {
  return quickPayAccount(account) !== null;
}

/**
 * The account a request starts with: the one marked default, otherwise the first a QR can be made
 * for, otherwise the first. Null when there is none. `accounts` are in the user's order.
 */
export function defaultMyAccount<T extends Pick<MyAccount, "isDefault" | "payload" | "bankId" | "accountNumber">>(accounts: T[]): T | null {
  return accounts.find((account) => account.isDefault) ?? accounts.find(canRequestInto) ?? accounts[0] ?? null;
}

/** The QR asking for `amount` into this account with this note, or "" when no QR can be made for it. */
export function requestQrPayload(account: Pick<MyAccount, "payload" | "bankId" | "accountNumber">, amount: number, note: string) {
  const target = quickPayAccount(account);
  const whole = wholeAmount(amount);
  return target && whole > 0 ? buildVietQrWithAmount(target.bin, target.account, whole, note) : "";
}

/**
 * What is still owed once this amount is paid: "left" (0 = paid off), or "over" by how much it
 * passes what is owed. Shown under an amount, so "1.500.000 owed" is never read as what remains.
 */
export function owedAfter(owed: number, amount: number): { kind: "left"; amount: number } | { kind: "over"; amount: number } {
  const rest = wholeAmount(owed) - wholeAmount(amount);
  return rest >= 0 ? { kind: "left", amount: rest } : { kind: "over", amount: -rest };
}

export type RepaymentPart = { debtId: number; amount: number };

/**
 * How money that came in pays back debts the person owes me: all of it into the requested debt, or,
 * for a request over everything they owe (`debtId` null), into their open debts oldest first (by
 * date, then id). `owed` is the most it can pay, and `left` what does not fit: anything above 0 must
 * be settled by the user, never guessed.
 */
export function repaymentParts(debts: DebtSummary[], counterpartyId: number, debtId: number | null, amount: number) {
  const open = debts.filter(
    (debt) => debt.counterpartyId === counterpartyId && debt.direction === "they_owe_me" && !debt.deletedAt && debt.remainingAmount > 0 && (debtId === null || debt.id === debtId)
  );
  const key = (date: string) => date.split("/").reverse().join("");
  open.sort((a, b) => key(a.date).localeCompare(key(b.date)) || a.id - b.id);
  let rest = wholeAmount(amount);
  const parts: RepaymentPart[] = [];
  for (const debt of open) {
    if (rest <= 0) break;
    const paid = Math.min(rest, wholeAmount(debt.remainingAmount));
    if (paid > 0) parts.push({ debtId: debt.id, amount: paid });
    rest -= paid;
  }
  const owed = open.reduce((sum, debt) => sum + wholeAmount(debt.remainingAmount), 0);
  return { parts, owed, left: rest };
}

/** Who is paid, as the shared picture says it: the user's profile name, else the account holder. */
export function requestPayee(myName: string, account: Pick<MyAccount, "accountName">) {
  return myName.trim() || account.accountName.trim();
}

/** An own account in the shape the QR card, picture names and gallery keys take. */
export function myAccountAsCode(account: MyAccount): PaymentQrCode {
  return {
    id: account.id,
    uid: account.uid,
    counterpartyUid: "",
    label: account.label,
    payload: account.payload,
    source: account.source,
    bankId: account.bankId,
    accountNumber: account.accountNumber,
    accountName: account.accountName,
    imageUri: "",
    unreadable: false,
    usage: "normal",
    sortOrder: account.sortOrder,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt
  };
}
