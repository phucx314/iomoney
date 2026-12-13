import { ACCOUNT_NUMBER_MAX, AccountDetails, accountLast4, hasAccountNumber, sameBank } from "./accounts";
import { accountFromQr } from "./accountFromQr";
import { findBank } from "./banks";
import { plainText } from "./subscriptions";
import type { MyAccount } from "./types";
import { cleanAccountNumber, isAccountNumber, parsePaymentQr, typedQrPayload } from "./vietqr";

/**
 * Receiving money into one of the user's bank accounts or e-wallets (Accounts & cards): the switch,
 * the QR people scan to pay (a scanned one, or made from the typed number), the holder's name and the
 * default for request QRs. Cards never receive. Also how the old separate list of receiving
 * accounts (my_payment_accounts, before 2.36) is matched to these accounts. Pure functions.
 */

/** What an account keeps for receiving money. `payload` "" when no QR can be made (copy only). */
export type ReceivingInfo = {
  on: boolean;
  payload: string;
  source: "scan" | "typed";
  holderName: string;
  isDefault: boolean;
};

export const NO_RECEIVING: ReceivingInfo = { on: false, payload: "", source: "typed", holderName: "", isDefault: false };

/** Only bank accounts and e-wallets can be paid into: never a card, cash or "other". */
export function canReceive(kind: AccountDetails["kind"]) {
  return hasAccountNumber(kind);
}

/** The account number a code pays, without spaces; "" for codes that name none. */
function codeNumber(payload: string) {
  const read = payload ? parsePaymentQr(payload) : null;
  return read && (read.kind === "vietqr" || read.kind === "wallet") ? cleanAccountNumber(read.accountNumber) : "";
}

/** A code made for one payment (a fixed amount or a transfer note) is never an account's own QR. */
function isOneOff(payload: string) {
  const read = payload ? parsePaymentQr(payload) : null;
  return read?.kind === "vietqr" && (Boolean(read.amount) || Boolean(read.note));
}

/**
 * The QR an account is paid with: the scanned one while it still pays the number saved (or the
 * account has no full number, as a wallet paid through a bank's code), else one made from the
 * number (domain/vietqr typedQrPayload: "" for a wallet or an unknown bank, which can only be
 * copied). Null when there is nothing to pay into: not a bank account or wallet, or no number.
 */
export function receivingQr(details: Pick<AccountDetails, "kind" | "bankId" | "accountNumber">, scanned: string): { payload: string; source: "scan" | "typed" } | null {
  if (!canReceive(details.kind)) return null;
  const payload = scanned.trim();
  if (payload && !isOneOff(payload)) {
    const number = codeNumber(payload);
    if (number && (!details.accountNumber || number === details.accountNumber)) return { payload, source: "scan" };
  }
  const number = cleanAccountNumber(details.accountNumber);
  if (!isAccountNumber(number)) return null;
  return { payload: typedQrPayload(details.bankId || null, number), source: "typed" };
}

/** A receiving account as request QRs, the QR card and Settings read it (the type My receiving accounts used). */
export type ReceivingAccountRow = Pick<AccountDetails, "name" | "bankId" | "accountNumber"> & {
  id: number;
  receiving: ReceivingInfo;
  createdAt: string;
  updatedAt: string;
};

export function asMyAccount(row: ReceivingAccountRow, order: number): MyAccount {
  const read = row.receiving.payload ? parsePaymentQr(row.receiving.payload) : null;
  const fromCode = read && (read.kind === "vietqr" || read.kind === "wallet") ? read : null;
  return {
    id: row.id,
    uid: `account-${row.id}`,
    label: row.name,
    payload: row.receiving.payload,
    source: row.receiving.source,
    bankId: row.bankId || fromCode?.bankId || null,
    accountNumber: row.accountNumber || (fromCode ? cleanAccountNumber(fromCode.accountNumber) : ""),
    accountName: row.receiving.holderName,
    isDefault: row.receiving.isDefault,
    sortOrder: order,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

// ---------------------------------------------------------------------------
// The old list of receiving accounts, moved into Accounts & cards
// ---------------------------------------------------------------------------

/** An old receiving account (my_payment_accounts, or its "my_payment_qr" backup row). */
export type OldReceiving = { payload: string; source: "scan" | "typed"; bankId: string | null; accountNumber: string; accountName: string; label: string; isDefault: boolean };

/**
 * What an old receiving account is as an account: kind, bank, full number (digits only, else ""),
 * last 4, and the name a new account for it gets: the user's own label ("Luong"), else the bank's.
 * `knownBank` false when the bank is not one the app knows: it is kept, to be checked.
 */
export type ReceivingCandidate = Pick<AccountDetails, "kind" | "bankId" | "issuer" | "accountNumber" | "last4"> & { suggestedName: string; knownBank: boolean };

/** The label the user typed, unless it only names the bank (a scanned wallet's code says "MoMo"). */
function ownLabel(label: string, bankId: string) {
  const text = label.trim();
  const bank = findBank(bankId);
  if (!text || (bank && [bank.shortName, bank.id, bank.name].some((name) => plainText(name) === plainText(text)))) return "";
  return text;
}

/**
 * Reads an old receiving account the way a scan fills the account form (accountFromQr: a MoMo or
 * ZaloPay wallet paid through a bank's code is the wallet), else from its saved bank and number.
 * Null when it names no number at all. `fallbackName` names an account with neither a label nor a
 * known bank.
 */
export function receivingCandidate(item: OldReceiving, fallbackName: string): ReceivingCandidate | null {
  const read = item.source === "scan" && item.payload ? parsePaymentQr(item.payload) : null;
  const fill = read ? accountFromQr(read) : null;
  if (fill) {
    const name = ownLabel(item.label, fill.bankId) || fill.suggestedName;
    return { kind: fill.kind, bankId: fill.bankId, issuer: fill.issuer, accountNumber: fill.accountNumber, last4: fill.last4, suggestedName: name, knownBank: true };
  }
  const number = cleanAccountNumber(item.accountNumber);
  if (!number) return null;
  const bank = findBank(item.bankId);
  const digits = /^\d+$/.test(number) && number.length <= ACCOUNT_NUMBER_MAX ? number : "";
  const issuer = bank?.shortName ?? item.label.trim();
  return {
    kind: bank?.kind === "wallet" ? "ewallet" : "bank",
    bankId: bank?.id ?? "",
    issuer,
    accountNumber: digits,
    last4: accountLast4(number),
    suggestedName: ownLabel(item.label, bank?.id ?? "") || bank?.shortName || fallbackName,
    knownBank: Boolean(bank)
  };
}

export type ReceivingMatch = { type: "exact" | "last4"; id: number } | { type: "ambiguous" | "none" };

/**
 * Which account an old receiving account is: the one of the same kind and bank with the same full
 * number; else the one of that bank whose only number is the same last 4 (its full number is then
 * filled in). More than one either way is ambiguous: nothing is guessed. Without a full number
 * there is no match.
 */
export function matchReceiving(candidate: ReceivingCandidate, accounts: Array<Pick<AccountDetails, "kind" | "bankId" | "issuer" | "accountNumber" | "last4"> & { id: number }>): ReceivingMatch {
  if (!candidate.accountNumber) return { type: "none" };
  const sameKind = accounts.filter((account) => account.kind === candidate.kind && sameBank(account, candidate));
  const exact = sameKind.filter((account) => account.accountNumber === candidate.accountNumber);
  if (exact.length === 1) return { type: "exact", id: exact[0].id };
  if (exact.length > 1) return { type: "ambiguous" };
  const last4 = accountLast4(candidate.accountNumber);
  const partial = sameKind.filter((account) => !account.accountNumber && account.last4 !== "" && account.last4 === last4);
  if (partial.length === 1) return { type: "last4", id: partial[0].id };
  return partial.length > 1 ? { type: "ambiguous" } : { type: "none" };
}

/**
 * What the move did, for the one summary shown after it: merged into accounts, added as new, added
 * and to be checked, and old accounts that could not become an account at all (no number), which
 * stay in the backup taken before.
 */
export type ReceivingMergeSummary = { merged: number; added: number; review: number; skipped: number };

/** The receiving columns of an `accounts` row as stored (missing on rows read before 2.36). */
export type StoredReceiving = {
  receiving?: number | null;
  receive_payload?: string | null;
  receive_source?: string | null;
  holder_name?: string | null;
  receive_default?: number | null;
};

/** What a stored row keeps for receiving money: off for kinds that cannot receive, whatever was stored. */
export function readReceiving(row: StoredReceiving, kind: AccountDetails["kind"]): ReceivingInfo {
  if (!canReceive(kind)) return NO_RECEIVING;
  const on = row.receiving === 1;
  return {
    on,
    payload: row.receive_payload ?? "",
    source: row.receive_source === "scan" ? "scan" : "typed",
    holderName: row.holder_name ?? "",
    isDefault: on && row.receive_default === 1
  };
}
