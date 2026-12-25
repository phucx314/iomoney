import { builtInCategoriesMatching } from "../domain/category";
import { normalizeReportGroup } from "../domain/reportGroup";
import { DebtDirection, DebtKind, PeriodFilter, ReportGroup, Transaction, TransactionFilter } from "../domain/types";
import { csvDateToKey } from "./csv";

export const SQL_DATE_KEY = "substr(date, 7, 4) || '-' || substr(date, 4, 2) || '-' || substr(date, 1, 2)";

export type DbTransaction = {
  id: number;
  uid: string;
  external_id: string | null;
  note: string;
  amount: number;
  category: string;
  debt_id: number | null;
  debt_uid?: string | null;
  debt_payment_id?: number | null;
  debt_payment_uid?: string | null;
  debt_counterparty_name?: string | null;
  debt_note?: string | null;
  debt_direction?: DebtDirection | null;
  debt_kind?: DebtKind | null;
  transfer_id?: string | null;
  recurring_rule_id?: number | null;
  account: string;
  currency: string;
  date: string;
  event: string;
  exclude_report: number;
  report_group: ReportGroup | null;
  important: number;
  amount_uncertain?: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export function periodCondition(period: PeriodFilter): { where: string; params: string[] } {
  if (period.mode === "month") {
    if (period.month === "all") return { where: "", params: [] };
    return {
      where: "substr(date, 7, 4) || '-' || substr(date, 4, 2) = ?",
      params: [period.month]
    };
  }

  const start = csvDateToKey(period.startDate);
  const end = csvDateToKey(period.endDate);
  return {
    where: `${SQL_DATE_KEY} BETWEEN ? AND ?`,
    params: start <= end ? [start, end] : [end, start]
  };
}

export function periodLabel(period: PeriodFilter) {
  if (period.mode === "month") return period.month;
  return `${period.startDate} - ${period.endDate}`;
}

const DEBT_OF_ROW_MATCHES = `EXISTS (
  SELECT 1 FROM debts d JOIN counterparties c ON c.id = d.counterparty_id
  WHERE d.id = COALESCE(transactions.debt_id, (SELECT p.debt_id FROM debt_payments p WHERE p.id = transactions.debt_payment_id))
    AND (c.name LIKE ? OR d.note LIKE ?))`;

/** Where-clauses of a Ledger filter, for a query on `FROM transactions` (no alias). */
export function applyTransactionFilter(filter: TransactionFilter, where: string[], params: Array<string | number>) {
  if (filter.query.trim()) {
    const query = `%${filter.query.trim()}%`;
    // Built-in categories are stored in English but shown translated: match the label too.
    const builtIn = builtInCategoriesMatching(filter.query);
    const builtInClause = builtIn.length > 0 ? ` OR category IN (${builtIn.map(() => "?").join(", ")})` : "";
    // A debt row also answers to the person's name and to what the debt was for (its title).
    where.push(`(note LIKE ? OR category LIKE ? OR event LIKE ?${builtInClause} OR ${DEBT_OF_ROW_MATCHES})`);
    params.push(query, query, query, ...builtIn, query, query);
  }

  const periodWhere = periodCondition(filter.period);
  if (periodWhere.where) {
    where.push(periodWhere.where);
    params.push(...periodWhere.params);
  }

  if (filter.categories.length > 0) {
    where.push(`category IN (${filter.categories.map(() => "?").join(", ")})`);
    params.push(...filter.categories);
  }

  // Operating = income and expense, which includes payments of pay-later debts (they are
  // real spending). Debt = cash debt money plus every row a debt payment made.
  if (filter.scope === "operating") where.push("report_group <> 'debt'");
  if (filter.scope === "debt") where.push("(report_group = 'debt' OR debt_id IS NOT NULL OR debt_payment_id IS NOT NULL)");

  if (filter.uncertainOnly) where.push("amount_uncertain = 1");
  if (filter.flow === "expense") where.push("amount < 0");
  if (filter.flow === "income") where.push("amount > 0");
}

export function fromDb(row: DbTransaction): Transaction {
  const reportGroup = normalizeReportGroup(row.amount, row.category, row.report_group);
  return {
    id: row.id,
    uid: row.uid,
    externalId: row.external_id,
    note: row.note,
    amount: row.amount,
    category: row.category,
    reportGroup,
    debtId: row.debt_id,
    debtUid: row.debt_uid ?? null,
    debtPaymentId: row.debt_payment_id ?? null,
    debtPaymentUid: row.debt_payment_uid ?? null,
    debtCounterpartyName: row.debt_counterparty_name ?? null,
    debtNote: row.debt_note ?? null,
    debtDirection: row.debt_direction ?? null,
    debtKind: row.debt_kind ?? null,
    transferId: row.transfer_id ?? null,
    recurringRuleId: row.recurring_rule_id ?? null,
    account: row.account,
    currency: row.currency,
    date: row.date,
    event: row.event,
    excludeReport: row.exclude_report === 1,
    important: row.important === 1,
    amountUncertain: row.amount_uncertain === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at
  };
}
