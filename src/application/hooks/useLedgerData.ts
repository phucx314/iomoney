import { SetStateAction, startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { refreshWidgets } from "../../widgets";
import {
  getCashflowTrend,
  getFullCategorySummaryForPeriod,
  getLedgerFilterSummary,
  getPeriodSummary,
  getReportOverview,
  initDb,
  listAccountBalances,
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
import { loadSavedLanguage, t } from "../../i18n";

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

/** The Ledger's rows and totals for one filter, with the number of the read that got them. */
type LedgerRead = { read: number; rows: Transaction[]; totals: LedgerFilterSummary };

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
  // What ledger reads use: always the newest filter, whichever render started the read.
  const filterRef = useRef(filter);
  filterRef.current = filter;
  // Number of the newest ledger read; an older one that finishes late is dropped.
  const ledgerRead = useRef(0);
  // Category icons changed: the next rows replace the old ones even where no field differs.
  const redrawRows = useRef(false);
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
  const [debtReminders, setDebtReminders] = useState<DebtReminder[]>([]);
  const [reportOverview, setReportOverview] = useState<ReportOverview | null>(null);
  // Category icons are applied at render time (setCategoryIconOverrides): when they change,
  // rows must be redrawn even if their own fields did not.
  const lastCategoryMeta = useRef("");
  const monthOptions = useMemo(() => uniqueOptions(["all", ...months]), [months]);
  const categoryOptions = useMemo(() => uniqueOptions(["all", ...categories]), [categories]);

  /** Reads the rows and totals of the current filter, numbered so that showLedger can tell its age. */
  const readLedger = useCallback(async (): Promise<LedgerRead> => {
    const read = ++ledgerRead.current;
    const [rows, totals] = await Promise.all([listTransactions(filterRef.current, ledgerLimit.current), getLedgerFilterSummary(filterRef.current)]);
    return { read, rows, totals };
  }, []);

  /**
   * Shows a read unless a newer one has started since. Checked here, when it is about to be
   * shown, and not when the read finished: a full refresh still waits for its other queries
   * after its rows are in, and a filter change in that time (a Home card opening the Ledger
   * filtered) must not get the old rows back when the refresh ends.
   */
  const showLedger = useCallback((ledger: LedgerRead) => {
    if (ledger.read !== ledgerRead.current) return;
    const redraw = redrawRows.current;
    redrawRows.current = false;
    // Rows whose fields did not change keep their old object (and a list nothing changed in
    // keeps its old array): memoized rows and screens then skip the redraw after a save.
    setTransactions((previous) => (redraw ? ledger.rows : reuseUnchanged(previous, ledger.rows)));
    setLedgerSummary(ledger.totals);
  }, []);

  /**
   * After a filter change: only the Ledger's own two queries (nothing else depends on the filter),
   * drawn as an interruptible render so the app keeps answering taps meanwhile.
   */
  const refreshLedger = useCallback(async () => {
    const ledger = await readLedger();
    startTransition(() => showLedger(ledger));
  }, [readLedger, showLedger]);

  const refresh = useCallback(async () => {
    const [
      ledger,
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
      budgets,
      accounts,
      rules,
      upcoming,
      reminders,
      overview
    ] = await Promise.all([
      readLedger(),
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
      listBudgetStatuses(dashboardPeriod.mode === "month" && dashboardPeriod.month !== "all" ? dashboardPeriod.month : undefined),
      listAccountBalances(),
      listRecurringRules(),
      listUpcomingRecurring(),
      listDebtReminders(),
      getReportOverview()
    ]);
    const metaKey = JSON.stringify(meta);
    const iconsChanged = metaKey !== lastCategoryMeta.current;
    lastCategoryMeta.current = metaKey;
    if (iconsChanged) redrawRows.current = true;
    showLedger(ledger);
    setRecent((previous) => (iconsChanged ? latest : reuseUnchanged(previous, latest)));
    setMonths(allMonths);
    setCategories(allCategories);
    setCategoryMetadata(meta);
    setCounterparties((previous) => reuseUnchanged(previous, allCounterparties));
    setDebts((previous) => reuseUnchanged(previous, debtRows));
    setDebtPayments((previous) => reuseUnchanged(previous, debtPaymentRows));
    setCategoryIconOverrides(Object.fromEntries(meta.map((item) => [item.name, item.icon])));
    setSummary(monthSummary);
    setFullCategorySummary(fullCats);
    setCategoryDetailsSummary(categoryDetailCats);
    setReportCategorySummary(reportCats);
    setCashflowTrend(trend);
    setBudgetStatuses(budgets);
    setAccountBalances(accounts);
    setRecurringRules(rules);
    setUpcomingRecurring(upcoming);
    setDebtReminders(reminders);
    setReportOverview(overview);
    // Home-screen widgets show this month's numbers: redraw them after every data change.
    refreshWidgets();
    // `filter` is read through filterRef; it stays here so that effects which run on a new
    // `refresh` (the daily recurring check) still run when the filter changes.
  }, [categoryPeriod, dashboardPeriod, filter, readLedger, showLedger]);

  /** The next full refresh replaces every row, even unchanged ones (rows that depend on the day). */
  const redrawRowsNext = useCallback(() => {
    redrawRows.current = true;
  }, []);

  /** Reads the next page of the current filter's rows (the list calls it near the end). */
  const loadMoreTransactions = useCallback(async () => {
    ledgerLimit.current += LEDGER_PAGE_SIZE;
    const read = ledgerRead.current;
    try {
      const rows = await listTransactions(filter, ledgerLimit.current);
      // A newer read (another filter, a save) has its own rows.
      if (read !== ledgerRead.current) return;
      setTransactions((previous) => reuseUnchanged(previous, rows));
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Cannot load more transactions"));
    }
  }, [filter, notify]);

  useEffect(() => {
    // The saved language first, so even the first screen and migration notes use it.
    loadSavedLanguage()
      .then(() => initDb())
      .then(() => setReady(true))
      .catch((error) => {
        notify(error instanceof Error ? error.message : t("Cannot initialize database"));
        setReady(true);
      });
  }, [notify]);

  // Everything on start and when a period changes; only the Ledger when just its filter changed.
  const refreshedPeriods = useRef<{ dashboard: PeriodFilter; category: PeriodFilter } | null>(null);
  useEffect(() => {
    if (!ready) return;
    const last = refreshedPeriods.current;
    const filterOnly = last !== null && last.dashboard === dashboardPeriod && last.category === categoryPeriod;
    refreshedPeriods.current = { dashboard: dashboardPeriod, category: categoryPeriod };
    (filterOnly ? refreshLedger() : refresh()).catch((error) => {
      // Not loaded: the next change tries everything again.
      refreshedPeriods.current = null;
      notify(error instanceof Error ? error.message : t("Refresh failed"));
    });
  }, [categoryPeriod, dashboardPeriod, notify, ready, refresh, refreshLedger]);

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
    debtReminders,
    reportOverview,
    monthOptions,
    categoryOptions,
    loadMoreTransactions,
    refresh,
    redrawRowsNext
  };
}

function uniqueOptions(options: string[]) {
  return Array.from(new Set(options));
}

/**
 * The fresh list, but with the previous object for every row (matched by id) whose fields are
 * all equal, and the previous array itself when no row changed, moved, appeared or went away.
 */
function reuseUnchanged<T extends { id: number }>(previous: T[], next: T[]): T[] {
  if (previous.length === 0) return next;
  const byId = new Map(previous.map((item) => [item.id, item]));
  let same = previous.length === next.length;
  const merged = next.map((item, index) => {
    const old = byId.get(item.id);
    const kept = old && shallowEqual(old, item) ? old : item;
    if (kept !== previous[index]) same = false;
    return kept;
  });
  return same ? previous : merged;
}

function shallowEqual(a: object, b: object) {
  const aKeys = Object.keys(a);
  if (aKeys.length !== Object.keys(b).length) return false;
  for (const key of aKeys) {
    if ((a as Record<string, unknown>)[key] !== (b as Record<string, unknown>)[key]) return false;
  }
  return true;
}
