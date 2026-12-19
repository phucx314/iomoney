import { categoryLabel } from "./category";
import type { Transaction } from "./types";
import { vi } from "../i18n/vi";

/**
 * Notes a debt payment's ledger row gets when the payment has none of its own
 * (data/debtRepository paymentRowFields). They are stored in the language of the day,
 * so both languages are recognised; any name fits, as the contact may have been renamed since.
 */
const DERIVED_PAYMENT_NOTES = ["Debt payment · {{name}}", "Repaid by {{name}}", "Repaid to {{name}}"] as const;

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const DERIVED_PATTERNS = DERIVED_PAYMENT_NOTES.flatMap((key) => {
  const vietnamese = key === "Debt payment · {{name}}" ? `${vi["Debt payment"]} · {{name}}` : vi[key];
  return [key, vietnamese].map((template) => new RegExp(`^${template.split("{{name}}").map(escapeRegex).join(".+")}$`, "u"));
});

/** True when a payment row's note is the text the app made up, not one the user typed. */
export function isDerivedPaymentNote(note: string) {
  const clean = note.trim();
  return DERIVED_PATTERNS.some((pattern) => pattern.test(clean));
}

/**
 * Title of a ledger row. A debt payment's badge already says "Debt payment · name", so its title
 * is the payment's own note, else what the debt was for, else the category.
 */
export function ledgerRowTitle(tx: Pick<Transaction, "note" | "category" | "debtPaymentId" | "debtNote">) {
  if (!tx.debtPaymentId) return tx.note;
  const own = tx.note.trim();
  if (own && !isDerivedPaymentNote(own)) return tx.note;
  return tx.debtNote?.trim() || categoryLabel(tx.category);
}
