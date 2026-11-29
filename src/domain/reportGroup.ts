import { tk } from "../i18n";
import { ReportGroup } from "./types";

/**
 * Report groups decide what a row counts as in reports.
 *
 * - income / gift / refund: money in that counts as income.
 * - expense: money out that counts as expense.
 * - transfer: one leg of a move between the user's own accounts (neither).
 * - debt: money lent, borrowed or repaid in cash (its own debt cashflow, neither).
 *
 * "Pay later" debts have no debt rows: each payment is a normal income or expense row.
 */
export const REPORT_GROUP_LABEL: Record<ReportGroup, string> = {
  income: tk("Earned income"),
  gift: tk("Gift / support"),
  refund: tk("Refund"),
  transfer: tk("Transfer"),
  expense: tk("Expense"),
  debt: tk("Debt")
};

export const INCOME_REPORT_GROUPS: ReportGroup[] = ["income", "gift", "refund"];
export const REPORT_GROUPS: ReportGroup[] = ["income", "gift", "refund", "transfer", "expense", "debt"];

/** Debt report groups used before the debt rework. Old CSV files and old rows may still carry them. */
export const LEGACY_DEBT_REPORT_GROUPS = ["loan_out", "loan_repayment", "borrowed", "debt_payment"] as const;
type LegacyDebtReportGroup = (typeof LEGACY_DEBT_REPORT_GROUPS)[number];

export function isLegacyDebtReportGroup(value: string | null | undefined): value is LegacyDebtReportGroup {
  return Boolean(value && (LEGACY_DEBT_REPORT_GROUPS as readonly string[]).includes(value));
}

/** True for every value a CSV may carry, current or legacy. */
export function isReportGroup(value: string): value is ReportGroup {
  return REPORT_GROUPS.includes(value as ReportGroup) || isLegacyDebtReportGroup(value);
}

export function isDebtReportGroup(reportGroup?: string | null) {
  return reportGroup === "debt" || isLegacyDebtReportGroup(reportGroup);
}

/** Money direction of an old debt row (the old rows did not always store a signed amount). */
export function legacyDebtSignedAmount(reportGroup: string, amount: number) {
  const absAmount = Math.abs(amount);
  return reportGroup === "loan_out" || reportGroup === "debt_payment" ? -absAmount : absAmount;
}

export function inferReportGroup(amount: number, category: string): ReportGroup {
  if (amount < 0) return "expense";
  const normalized = category.toLowerCase();
  if (["gift", "donation", "support", "cho", "tang"].some((key) => normalized.includes(key))) return "gift";
  if (["refund", "deposit", "return", "hoan"].some((key) => normalized.includes(key))) return "refund";
  return "income";
}

/**
 * The group a row is saved with. Legacy debt groups become "debt". Transfer and debt are
 * kept as given (they are set by the transfer and debt code, never typed by the user).
 */
export function normalizeReportGroup(amount: number, category: string, reportGroup?: string | null): ReportGroup {
  if (isDebtReportGroup(reportGroup)) return "debt";
  if (reportGroup === "transfer") return "transfer";
  if (amount < 0) return "expense";
  if (amount === 0 && reportGroup && REPORT_GROUPS.includes(reportGroup as ReportGroup)) return reportGroup as ReportGroup;
  if (!reportGroup || reportGroup === "expense") return inferReportGroup(amount, category);
  return REPORT_GROUPS.includes(reportGroup as ReportGroup) ? (reportGroup as ReportGroup) : inferReportGroup(amount, category);
}
