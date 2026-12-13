import { AccountKind, matchBankByName } from "./accounts";
import { findBank } from "./banks";
import { ParsedQr, cleanAccountNumber, paymentAccountKey, paymentQrDraft } from "./vietqr";

/**
 * A payment QR read into the Accounts & cards form: the bank or wallet, the kind, the last 4 digits
 * of the account and a name to start from. Accounts & cards never keeps the full number; the QR
 * itself (with its full number and holder name) is only kept when the user also saves it as a
 * receiving account. Pure functions.
 */

/** What a QR fills in the account form, and what is offered for My receiving accounts. */
export type QrAccountFill = {
  kind: Extract<AccountKind, "bank" | "ewallet">;
  bankId: string;
  issuer: string;
  /** The account number's last 4 digits, or "" when it has fewer. */
  last4: string;
  /** The bank's own name: the list adds "••1234" after it, so it is not repeated here. */
  suggestedName: string;
  /** The QR as a receiving account (payload and holder name as read), or null when it cannot be paid into again (a QR for one fixed amount). */
  receiving: NonNullable<ReturnType<typeof paymentQrDraft>> | null;
};

/** The last 4 digits of an account number, or "" when it has fewer than 4. */
export function accountLast4(accountNumber: string) {
  const digits = cleanAccountNumber(accountNumber).replace(/\D/g, "");
  return digits.length >= 4 ? digits.slice(-4) : "";
}

/**
 * What a read QR fills, or null when it is not an account of a bank or wallet the app knows: a
 * damaged code, a code that is not for payments, or a bank that is not in the list.
 */
export function accountFromQr(code: ParsedQr): QrAccountFill | null {
  if (code.kind !== "vietqr" && code.kind !== "wallet") return null;
  // A MoMo or ZaloPay wallet paid through a bank's VietQR is the wallet, not that bank.
  const wallet = code.kind === "vietqr" && code.walletLabel ? matchBankByName(code.walletLabel) : null;
  const bank = wallet ?? findBank(code.bankId);
  if (!bank) return null;
  const draft = paymentQrDraft(code);
  return {
    kind: bank.kind === "wallet" ? "ewallet" : "bank",
    bankId: bank.id,
    issuer: bank.shortName,
    last4: accountLast4(code.accountNumber),
    suggestedName: bank.shortName,
    receiving: draft && paymentAccountKey(draft) ? draft : null
  };
}

/** A name no account has yet: the given one, then "Name 2", "Name 3"... */
export function freeAccountName(base: string, taken: string[]) {
  const used = new Set(taken.map((name) => name.trim().toLowerCase()));
  if (!used.has(base.trim().toLowerCase())) return base;
  for (let n = 2; ; n += 1) {
    const name = `${base} ${n}`;
    if (!used.has(name.toLowerCase())) return name;
  }
}
