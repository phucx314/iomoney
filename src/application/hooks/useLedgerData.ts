import { SetStateAction, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { refreshWidgets } from "../../widgets";
import {
  getCashflowTrend,
  getFullCategorySummaryForPeriod,
  getLedgerFilterSummary,
  getPeriodSummary,
  getReportOverview,
  initDb,
  listAccountBalances,
  listBackupSnapshots,
  listCounterparties,
  listDebtPaymentHistory,
  listDebtReminders,
  listDebtSummaries,
  listCategoryMetadata,
  listCategories,
  listMonths,
  listBudgetStatuses,
  listRecurringRules,
  listUpcomingRecurring,
  listTransactions,
  listTransactionsForPeriod
} from "../../data/db";
import { setCategoryIconOverrides } from "../../domain/category";
import {
  CategoryMetadata,
  CategorySummary,
  CashflowTrendPoint,
  AccountBalance,
  BackupSnapshot,
  BudgetStatus,
  Counterparty,
  DebtSummary,
  DebtPaymentHistory,
  DebtReminder,
  LedgerFilterSummary,
  MonthlySummary,
  PeriodFilter,
  RecurringRule,
  ReportOverview,
  Transaction,
  TransactionFilter,
  UpcomingRecurringRow
} from "../../domain/types";

export const EMPTY_FILTER: TransactionFilter = {
  query: "",
  period: { mode: "month", month: "all" },
  categories: [],
  flow: "all",
  scope: "all",
  sort: "dateDesc"
};

/** How many ledger rows are read at a time; more load as the list scrolls. */
export const LEDGER_PAGE_SIZE = 500;

export function useLedgerData(notify: (message: string) => void) {
  const [ready, setReady] = useState(false);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [recent, setRecent] = useState<Transaction[]>([]);
  const [months, setMonths] = useState<string[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [categoryMetadata, setCategoryMetadata] = useState<CategoryMetadata[]>([]);
  const [counterparties, setCounterparties] = useState<Counterparty[]>([]);
  const [debts, setDebts] = useState<DebtSummary[]>([]);
  const [debtPayments, setDebtPayments] = useState<DebtPaymentHistory[]>([]);
  const [dashboardPeriod, setDashboardPeriod] = useState<PeriodFilter>({ mode: "month", month: "all" });
  const [categoryPeriod, setCategoryPeriod] = useState<PeriodFilter>({ mode: "month", month: "all" });
  const [filter, setFilterState] = useState<TransactionFilter>(EMPTY_FILTER);
  // Rows of the current filter that the Ledger list has asked for so far.
  const ledgerLimit = useRef(LEDGER_PAGE_SIZE);
  const setFilter = useCallback((next: SetStateAction<TransactionFilter>) => {
    ledgerLimit.current = LEDGER_PAGE_SIZE;
    setFilterState(next);
  }, []);
  const [summary, setSummary] = useState<MonthlySummary | null>(null);
  const [fullCategorySummary, setFullCategorySummary] = useState<CategorySummary[]>([]);
  const [categoryDetailsSummary, setCategoryDetailsSummary] = useState<CategorySummary[]>([]);
  const [reportCategorySummary, setReportCategorySummary] = useState<CategorySummary[]>([]);
  const [cashflowTrend, setCashflowTrend] = useState<CashflowTrendPoint[]>([]);
  const [ledgerSummary, setLedgerSummary] = useState<LedgerFilterSummary>({ earned: 0, spent: 0, count: 0 });
  const [budgetStatuses, setBudgetStatuses] = useState<BudgetStatus[]>([]);
  const [accountBalances, setAccountBalances] = useState<AccountBalance[]>([]);
  const [recurringRules, setRecurringRules] = useState<RecurringRule[]>([]);
  const [upcomingRecurring, setUpcomingRecurring] = useState<UpcomingRecurringRow[]>([]);
  const [backupSnapshots, setBackupSnapshots] = useState<BackupSnapshot[]>([]);
  const [debtReminders, setDebtReminders] = useState<DebtReminder[]>([]);
  const [reportOverview, setReportOverview] = useState<ReportOverview | null>(null);
  const monthOptions = useMemo(() => uniqueOptions(["all", ...months]), [months]);
  const categoryOptions = useMemo(() => uniqueOptions(["all", ...categories]), [categories]);

  const refresh = useCallback(async () => {
    const [
      txs,
      latest,
      allMonths,
      allCategories,
      meta,
      allCounterparties,
      debtRows,
      debtPaymentRows,
      monthSummary,
      fullCats,
      categoryDetailCats,
      reportCats,
      trend,
      filterSummary,
      budgets,
      accounts,
      rules,
      upcoming,
      backups,
      reminders,
      overview
    ] = await Promise.all([
      listTransactions(filter, ledgerLimit.current),
      listTransactionsForPeriod(dashboardPeriod, 8),
      listMonths(),
      listCategories(),
      listCategoryMetadata(),
      listCounterparties(),
      listDebtSummaries(),
      listDebtPaymentHistory(),
      getPeriodSummary(dashboardPeriod),
      getFullCategorySummaryForPeriod(dashboardPeriod),
      getFullCategorySummaryForPeriod(categoryPeriod),
      getFullCategorySummaryForPeriod({ mode: "month", month: "all" }),
      getCashflowTrend(null),
      getLedgerFilterSummary(filter),
      listBudgetStatuses(dashboardPeriod.mode === "month" && dashboardPeriod.month !== "all" ? dashboardPeriod.month : undefined),
      listAccountBalances(),
      listRecurringRules(),
      listUpcomingRecurring(),
      listBackupSnapshots(),
      listDebtReminders(),
      getReportOverview()
    ]);
    setTransactions(txs);
    setRecent(latest);
    setMonths(allMonths);
    setCategories(allCategories);
    setCategoryMetadata(meta);
    setCounterparties(allCounterparties);
    setDebts(debtRows);
    setDebtPayments(debtPaymentRows);
    setCategoryIconOverrides(Object.fromEntries(meta.map((item) => [item.name, item.icon])));
    setSummary(monthSummary);
    setFullCategorySummary(fullCats);
    setCategoryDetailsSummary(categoryDetailCats);
    setReportCategorySummary(reportCats);
    setCashflowTrend(trend);
    setLedgerSummary(filterSummary);
    setBudgetStatuses(budgets);
    setAccountBalances(accounts);
    setRecurringRules(rules);
    setUpcomingRecurring(upcoming);
    setBackupSnapshots(backups);
    setDebtReminders(reminders);
    setReportOverview(overview);
    // Home-screen widgets show this month's numbers: redraw them after every data change.
    refreshWidgets();
  }, [categoryPeriod, dashboardPeriod, filter]);

  /** Reads the next page of the current filter's rows (the list calls it near the end). */
  const loadMoreTransactions = useCallback(async () => {
    ledgerLimit.current += LEDGER_PAGE_SIZE;
    try {
      setTransactions(await listTransactions(filter, ledgerLimit.current));
    } catch (error) {
      notify(error instanceof Error ? error.message : "Cannot load more transactions");
    }
  }, [filter, notify]);

  useEffect(() => {
    initDb()
      .then(() => setReady(true))
      .catch((error) => {
        notify(error instanceof Error ? error.message : "Cannot initialize database");
        setReady(true);
      });
  }, [notify]);

  useEffect(() => {
    if (ready) refresh().catch((error) => notify(error instanceof Error ? error.message : "Refresh failed"));
  }, [notify, ready, refresh]);

  return {
    ready,
    transactions,
    recent,
    months,
    categories,
    categoryMetadata,
    counterparties,
    debts,
    debtPayments,
    dashboardPeriod,
    setDashboardPeriod,
    categoryPeriod,
    setCategoryPeriod,
    filter,
    setFilter,
    summary,
    fullCategorySummary,
    categoryDetailsSummary,
    reportCategorySummary,
    cashflowTrend,
    ledgerSummary,
    budgetStatuses,
    accountBalances,
    recurringRules,
    upcomingRecurring,
    backupSnapshots,
    debtReminders,
    reportOverview,
    monthOptions,
    categoryOptions,
    loadMoreTransactions,
    refresh
  };
}

function uniqueOptions(options: string[]) {
  return Array.from(new Set(options));
}
