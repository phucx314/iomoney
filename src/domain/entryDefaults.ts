import { BANK_APP_ROW_LIMIT } from "./bankApps";
import { isBuiltInCategory } from "./category";
import { DEFAULT_TRANSFER_NOTE } from "./quickPay";
import type { DebtDirection, DebtKind, Transaction } from "./types";

/**
 * What a new transaction or debt starts with, chosen in Settings ("Defaults for new entries").
 * Stored as JSON in one setting; not part of CSV backups, like the app's other settings.
 */
export type EntryDefaults = {
  /** A category name, or LAST_USED_CATEGORY (the category of the latest plain expense). */
  transactionCategory: string;
  /** An account name, or "" for the app's own choice (Cash). */
  transactionAccount: string;
  debtDirection: DebtDirection;
  debtKind: DebtKind;
  /** An account name, or "" for the app's own choice (the first account). */
  debtAccount: string;
  /** Transfer note for paying a debt by QR: "{name}" = the profile name, "{to}" = the person paid. May be "". */
  transferNote: string;
  /**
   * Banking apps quick pay shows a button for (BankApp ids): the ones opened last, latest first, at
   * most BANK_APP_ROW_LIMIT (see rememberBankApp). Before 2.23 any number were kept, in the order
   * chosen: reading keeps the first ones.
   */
  bankApps: string[];
};

export const ENTRY_DEFAULTS_SETTING = "entryDefaults";
/** The category choice "Use the last one" (category names are never stored with this prefix). */
export const LAST_USED_CATEGORY = "@last";
/** Built-in ("Ăn uống" in Vietnamese): the app's default, and the fallback when a chosen category is gone. */
export const FALLBACK_CATEGORY = "Food & Beverage";
/** Account a transaction gets when nothing else is chosen (makeBlankTransaction). */
export const TRANSACTION_ACCOUNT_FALLBACK = "Cash";

export const APP_ENTRY_DEFAULTS: EntryDefaults = {
  transactionCategory: FALLBACK_CATEGORY,
  transactionAccount: "",
  debtDirection: "i_owe_them",
  debtKind: "cash",
  debtAccount: "",
  transferNote: DEFAULT_TRANSFER_NOTE,
  bankApps: []
};

const text = (value: unknown, fallback: string) => (typeof value === "string" ? value.trim() : fallback);

/** Reads the stored setting; anything missing or unreadable takes the app's default. */
export function parseEntryDefaults(raw: string | null | undefined): EntryDefaults {
  let saved: Record<string, unknown> = {};
  try {
    const value = raw ? JSON.parse(raw) : null;
    if (value && typeof value === "object" && !Array.isArray(value)) saved = value;
  } catch {
    saved = {};
  }
  const d = APP_ENTRY_DEFAULTS;
  return {
    transactionCategory: text(saved.transactionCategory, d.transactionCategory) || d.transactionCategory,
    transactionAccount: text(saved.transactionAccount, d.transactionAccount),
    debtDirection: saved.debtDirection === "they_owe_me" || saved.debtDirection === "i_owe_them" ? saved.debtDirection : d.debtDirection,
    debtKind: saved.debtKind === "cash" || saved.debtKind === "deferred" ? saved.debtKind : d.debtKind,
    debtAccount: text(saved.debtAccount, d.debtAccount),
    transferNote: text(saved.transferNote, d.transferNote),
    bankApps: Array.isArray(saved.bankApps) ? [...new Set(saved.bankApps.filter((id): id is string => typeof id === "string" && id.trim() !== ""))].slice(0, BANK_APP_ROW_LIMIT) : d.bankApps
  };
}

/** The category of the latest plain expense the user added (no transfer or debt row), or "". */
export function lastExpenseCategory(recent: Transaction[]): string {
  const last = recent
    .filter((tx) => tx.amount < 0 && tx.reportGroup === "expense" && !tx.transferId && !tx.debtId && !tx.debtPaymentId && tx.category.trim())
    .reduce<Transaction | null>((latest, tx) => (!latest || tx.createdAt > latest.createdAt ? tx : latest), null);
  return last?.category ?? "";
}

/**
 * The category a new transaction starts with. A chosen category that no longer exists (no row
 * or category entry uses it) falls back to Food & Beverage; "Use the last one" with no expense
 * yet does too. Built-in categories always exist.
 */
export function newTransactionCategory(defaults: EntryDefaults, categories: string[], recent: Transaction[]): string {
  const exists = (name: string) => Boolean(name.trim()) && (isBuiltInCategory(name) || categories.includes(name));
  const chosen = defaults.transactionCategory === LAST_USED_CATEGORY ? lastExpenseCategory(recent) : defaults.transactionCategory;
  if (exists(chosen)) return chosen;
  return exists(FALLBACK_CATEGORY) ? FALLBACK_CATEGORY : "";
}

/** The chosen account while it still exists, otherwise `automatic` (the app's own choice). */
export function newEntryAccount(chosen: string, accounts: string[], automatic: string): string {
  return chosen && accounts.includes(chosen) ? chosen : automatic;
}
