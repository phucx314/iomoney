import { CashflowTrendPoint, CategorySummary, LedgerFilterSummary, MonthlySummary, PeriodFilter, ReportOverview, TransactionFilter } from "../domain/types";
import { database } from "./database";
import { DayTotals } from "../domain/monthCalendar";
import { applyTransactionFilter, periodCondition, periodLabel } from "./queryHelpers";

/**
 * What reports count.
 *
 * - Rows marked "Exclude from report" are never counted (account balances still are).
 * - Both legs of a paired transfer move money between the user's own accounts: neither
 *   income nor expense.
 * - Cash debt money (lending, borrowing, repayments; report group "debt") is its own
 *   debt cashflow, never income or expense. Payments of pay-later debts are real
 *   income / expense rows and count as such, on the day they are paid.
 * - Old rows still marked "transfer" but never paired keep counting as income until the
 *   user reviews them, so no number changes behind their back.
 */
const COUNTED = "deleted_at IS NULL AND exclude_report = 0";
const INCOME_GROUPS = "('income', 'gift', 'refund', 'transfer')";
const OPERATING = `${COUNTED} AND transfer_id IS NULL AND report_group IN ('income', 'gift', 'refund', 'transfer', 'expense')`;
/** Row-level form of OPERATING for use inside CASE (the WHERE already applies COUNTED). */
const OPERATING_ROW = "(transfer_id IS NULL AND report_group IN ('income', 'gift', 'refund', 'transfer', 'expense'))";
const IS_INFLOW = `(amount > 0 AND report_group IN ${INCOME_GROUPS})`;
const IS_OUTFLOW = "(amount < 0 AND report_group = 'expense')";
const IS_DEBT_IN = "(report_group = 'debt' AND amount > 0)";
const IS_DEBT_OUT = "(report_group = 'debt' AND amount < 0)";

export async function getMonthlySummary(month: string): Promise<MonthlySummary> {
  return getPeriodSummary({ mode: "month", month });
}

export async function getPeriodSummary(period: PeriodFilter): Promise<MonthlySummary> {
  const db = await database();
  const periodWhere = periodCondition(period);
  const row = await db.getFirstAsync<{
    income: number | null;
    gift: number | null;
    refund: number | null;
    transfer: number | null;
    total_inflow: number | null;
    expense: number | null;
    debt_cash_in: number | null;
    debt_cash_out: number | null;
    count: number;
    uncertain_count: number | null;
  }>(
    `SELECT
       SUM(CASE WHEN ${OPERATING_ROW} AND amount > 0 AND report_group = 'income' THEN amount ELSE 0 END) AS income,
       SUM(CASE WHEN ${OPERATING_ROW} AND amount > 0 AND report_group = 'gift' THEN amount ELSE 0 END) AS gift,
       SUM(CASE WHEN ${OPERATING_ROW} AND amount > 0 AND report_group = 'refund' THEN amount ELSE 0 END) AS refund,
       SUM(CASE WHEN ${OPERATING_ROW} AND amount > 0 AND report_group = 'transfer' THEN amount ELSE 0 END) AS transfer,
       SUM(CASE WHEN ${OPERATING_ROW} AND ${IS_INFLOW} THEN amount ELSE 0 END) AS total_inflow,
       SUM(CASE WHEN ${OPERATING_ROW} AND ${IS_OUTFLOW} THEN ABS(amount) ELSE 0 END) AS expense,
       SUM(CASE WHEN ${IS_DEBT_IN} THEN ABS(amount) ELSE 0 END) AS debt_cash_in,
       SUM(CASE WHEN ${IS_DEBT_OUT} THEN ABS(amount) ELSE 0 END) AS debt_cash_out,
       COUNT(*) AS count,
       SUM(CASE WHEN amount_uncertain = 1 THEN 1 ELSE 0 END) AS uncertain_count
     FROM transactions
     WHERE ${COUNTED} ${periodWhere.where ? `AND ${periodWhere.where}` : ""}`,
    periodWhere.params
  );
  const totalInflow = row?.total_inflow ?? 0;
  const expense = row?.expense ?? 0;
  return {
    month: periodLabel(period),
    income: row?.income ?? 0,
    gift: row?.gift ?? 0,
    refund: row?.refund ?? 0,
    transfer: row?.transfer ?? 0,
    totalInflow,
    expense,
    net: totalInflow - expense,
    debtCashIn: row?.debt_cash_in ?? 0,
    debtCashOut: row?.debt_cash_out ?? 0,
    count: row?.count ?? 0,
    uncertainCount: row?.uncertain_count ?? 0
  };
}

/**
 * Each day's income and expense in a month ("yyyy-mm"), for the Dashboard's calendar: one grouped
 * read, counted exactly like getPeriodSummary's total income and expense (so the days add up to
 * the month's totals), and its records counted like getPeriodSummary's count. Days without records
 * are left out.
 */
export async function getDailyTotals(month: string): Promise<DayTotals[]> {
  const db = await database();
  const periodWhere = periodCondition({ mode: "month", month });
  const rows = await db.getAllAsync<{ date: string; income: number | null; expense: number | null; count: number; uncertain: number | null }>(
    `SELECT
       date,
       SUM(CASE WHEN ${OPERATING_ROW} AND ${IS_INFLOW} THEN amount ELSE 0 END) AS income,
       SUM(CASE WHEN ${OPERATING_ROW} AND ${IS_OUTFLOW} THEN ABS(amount) ELSE 0 END) AS expense,
       COUNT(*) AS count,
       SUM(CASE WHEN amount_uncertain = 1 THEN 1 ELSE 0 END) AS uncertain
     FROM transactions
     WHERE ${COUNTED} ${periodWhere.where ? `AND ${periodWhere.where}` : ""}
     GROUP BY date`,
    periodWhere.params
  );
  // Days with records but no income or expense (a transfer, a debt) stay: their records are counted.
  return rows.map((row) => ({ date: row.date, income: row.income ?? 0, expense: row.expense ?? 0, count: row.count, uncertain: row.uncertain ?? 0 }));
}

export async function getCategorySummary(month: string): Promise<CategorySummary[]> {
  return getCategorySummaryForPeriod({ mode: "month", month });
}

export async function getCashflowTrend(limit: number | null = 6): Promise<CashflowTrendPoint[]> {
  const db = await database();
  const rows = await db.getAllAsync<{
    month: string;
    cash_in: number | null;
    cash_out: number | null;
    count: number;
  }>(
    `SELECT
       substr(date, 7, 4) || '-' || substr(date, 4, 2) AS month,
       SUM(CASE WHEN ${IS_INFLOW} THEN amount ELSE 0 END) AS cash_in,
       SUM(CASE WHEN ${IS_OUTFLOW} THEN ABS(amount) ELSE 0 END) AS cash_out,
       COUNT(*) AS count
     FROM transactions
     WHERE ${OPERATING}
     GROUP BY month
     ORDER BY month DESC
     ${limit === null ? "" : "LIMIT ?"}`,
    limit === null ? [] : [limit]
  );

  return rows
    .map((row) => {
      const cashIn = row.cash_in ?? 0;
      const cashOut = row.cash_out ?? 0;
      return {
        month: row.month,
        cashIn,
        cashOut,
        net: cashIn - cashOut,
        count: row.count
      };
    })
    .reverse();
}

export async function getCategorySummaryForPeriod(period: PeriodFilter): Promise<CategorySummary[]> {
  const db = await database();
  const periodWhere = periodCondition(period);
  const rows = await db.getAllAsync<CategorySummary>(
    `SELECT category, SUM(ABS(amount)) AS amount, COUNT(*) AS count, 'expense' AS flow
     FROM transactions
     WHERE ${OPERATING}
       AND ${IS_OUTFLOW}
       ${periodWhere.where ? `AND ${periodWhere.where}` : ""}
     GROUP BY category
     ORDER BY amount DESC
     LIMIT 4`,
    periodWhere.params
  );
  return rows;
}

export async function getFullCategorySummaryForPeriod(period: PeriodFilter): Promise<CategorySummary[]> {
  const db = await database();
  const periodWhere = periodCondition(period);
  const rows = await db.getAllAsync<CategorySummary>(
    `SELECT
       category,
       CASE WHEN amount > 0 THEN 'income' ELSE 'expense' END AS flow,
       SUM(ABS(amount)) AS amount,
       COUNT(*) AS count
     FROM transactions
     WHERE ${OPERATING}
       AND (${IS_INFLOW} OR ${IS_OUTFLOW})
       ${periodWhere.where ? `AND ${periodWhere.where}` : ""}
     GROUP BY flow, category
     ORDER BY flow ASC, amount DESC`,
    periodWhere.params
  );
  return rows;
}

export async function getLedgerFilterSummary(filter: TransactionFilter): Promise<LedgerFilterSummary> {
  const db = await database();
  const where: string[] = ["deleted_at IS NULL"];
  const params: Array<string | number> = [];
  applyTransactionFilter(filter, where, params);

  const row = await db.getFirstAsync<{ earned: number | null; spent: number | null; count: number }>(
    `SELECT
       SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END) AS earned,
       SUM(CASE WHEN amount < 0 THEN amount ELSE 0 END) AS spent,
       COUNT(*) AS count
     FROM transactions
     WHERE ${where.join(" AND ")}`,
    params
  );

  return {
    earned: row?.earned ?? 0,
    spent: row?.spent ?? 0,
    count: row?.count ?? 0
  };
}

export async function getReportOverview(): Promise<ReportOverview> {
  const db = await database();
  const trend = await getCashflowTrend(null);
  const debt = await db.getFirstAsync<{ debt_in: number | null; debt_out: number | null }>(
    `SELECT
       SUM(CASE WHEN ${IS_DEBT_IN} THEN ABS(amount) ELSE 0 END) AS debt_in,
       SUM(CASE WHEN ${IS_DEBT_OUT} THEN ABS(amount) ELSE 0 END) AS debt_out
     FROM transactions
     WHERE ${COUNTED}`
  );
  const totalCashIn = trend.reduce((sum, point) => sum + point.cashIn, 0);
  const totalCashOut = trend.reduce((sum, point) => sum + point.cashOut, 0);
  const records = trend.reduce((sum, point) => sum + point.count, 0);
  const net = totalCashIn - totalCashOut;
  const bestMonth = [...trend].sort((a, b) => b.net - a.net)[0] ?? null;
  const weakestMonth = [...trend].sort((a, b) => a.net - b.net)[0] ?? null;
  return {
    records,
    months: trend.length,
    totalCashIn,
    totalCashOut,
    debtCashIn: debt?.debt_in ?? 0,
    debtCashOut: debt?.debt_out ?? 0,
    net,
    averageMonthlyNet: trend.length > 0 ? net / trend.length : 0,
    bestMonth,
    weakestMonth
  };
}
