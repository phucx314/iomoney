import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { categoryLabel, flowLabel, LEDGER_SCOPE_LABEL } from "../../../domain/category";
import { LedgerFilterSummary, Transaction, TransactionFilter } from "../../../domain/types";
import { FilterButton, FitText, Icon, IconName, SearchBox, SectionHeader, useCommonStyles } from "../../../shared/components";
import { compactVnd, formatSignedVnd, maskAmount, periodChipLabel } from "../../../shared/format";
import { useStableCallback } from "../../../shared/stableHandlers";
import { CollapsingHeader, useScrollChrome } from "../../../shared/ui/collapsingHeader";
import { makeStyles, softTint, useTheme } from "../../../theme";
import { BulkActionsToolbar } from "../components/BulkActionsToolbar";
import { LedgerList } from "../components/LedgerList";
import { LedgerScopeSwitch } from "../components/LedgerScopeSwitch";
import { sortLabel, TransactionFilterSheet } from "../components/TransactionFilterSheet";
import { i18n, t, tk } from "../../../i18n";

const LEDGER_SECTION_TITLE: Record<TransactionFilter["scope"], string> = {
  all: tk("All transactions"),
  operating: tk("Operating transactions"),
  debt: tk("Debt transactions")
};

type TransactionsScreenProps = {
  filter: TransactionFilter;
  setFilter: (filter: TransactionFilter) => void;
  monthOptions: string[];
  categoryOptions: string[];
  transactions: Transaction[];
  ledgerSummary: LedgerFilterSummary;
  onLoadMore: () => Promise<void> | void;
  onOpenTransaction: (tx: Transaction) => void;
  selectedIds: number[];
  onToggleSelection: (id: number) => void;
  onClearSelection: () => void;
  onMoveSelected: (category: string) => void;
  onMarkSelectedImportant: () => void;
  onUnmarkSelectedImportant: () => void;
  onDeleteSelected: () => void;
  busy: boolean;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
  /** The header's eye button: the two totals show as a mask (the records keep their amounts). */
  totalsHidden: boolean;
};

export const useLedgerHeaderStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    panel: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.md },
    summaryRow: { flexDirection: "row", gap: space.sm },
    summaryItem: {
      flex: 1,
      minHeight: 58,
      borderRadius: radius.lg,
      paddingHorizontal: space.md,
      paddingVertical: space.sm + 2,
      justifyContent: "center",
      gap: space.xs + 2
    },
    summaryHeader: { flexDirection: "row", alignItems: "center", gap: space.sm },
    summaryIcon: { width: 24, height: 24, borderRadius: radius.round, alignItems: "center", justifyContent: "center" },
    summaryLabel: { flex: 1, color: c.muted, fontSize: type.size.caption, fontFamily: f.bold, textTransform: "uppercase", letterSpacing: type.letterSpacing.wide },
    summaryValue: { fontFamily: f.numeric, fontVariant: ["lining-nums" as const], letterSpacing: type.letterSpacing.tight }
  };
});

export function TransactionsScreen({
  filter,
  setFilter,
  monthOptions,
  categoryOptions,
  transactions,
  ledgerSummary,
  onLoadMore,
  onOpenTransaction,
  selectedIds,
  onToggleSelection,
  onClearSelection,
  onMoveSelected,
  onMarkSelectedImportant,
  onUnmarkSelectedImportant,
  onDeleteSelected,
  busy,
  scrollOffset,
  onScrollOffsetChange,
  totalsHidden
}: TransactionsScreenProps) {
  const insets = useSafeAreaInsets();
  const styles = useLedgerHeaderStyles();
  const common = useCommonStyles();
  const theme = useTheme();
  const { colors } = theme;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchText, setSearchText] = useState(filter.query);
  const [searchFocused, setSearchFocused] = useState(false);
  const listRef = useRef<FlatList<Transaction>>(null);
  // Search, scope and filter slide away while the list scrolls down; they stay while in use
  // (typing a search, picking rows for the toolbar below them).
  const chrome = useScrollChrome({ endGap: theme.space.pageBottom + insets.bottom, forceVisible: searchFocused || filtersOpen || selectedIds.length > 0 });
  const scrollToTop = useCallback(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
    onScrollOffsetChange(0);
  }, [onScrollOffsetChange]);
  const periodSummary = periodChipLabel(filter.period);
  const categorySummary =
    filter.categories.length === 0 ? t("All categories") : filter.categories.length <= 2 ? filter.categories.map((name) => categoryLabel(name)).join(", ") : t("{{count}} categories", { count: filter.categories.length });
  const debtScope = filter.scope === "debt";
  const outColor = debtScope ? colors.debtReceivable : colors.expense;
  const inColor = debtScope ? colors.debtPayable : colors.income;
  const filterSummary = [
    t(LEDGER_SCOPE_LABEL[filter.scope]),
    flowLabel(filter.flow, filter.scope),
    periodSummary,
    categorySummary,
    sortLabel(filter.sort),
    filter.uncertainOnly ? t("Amount not sure") : null
  ]
    .filter(Boolean)
    .join(" / ");
  const hasActiveFilters =
    filter.query.trim().length > 0 ||
    filter.scope !== "all" ||
    filter.flow !== "all" ||
    filter.period.mode !== "month" ||
    filter.period.month !== "all" ||
    filter.categories.length > 0 ||
    filter.sort !== "dateDesc" ||
    Boolean(filter.uncertainOnly);
  const resetFilters = () => {
    setSearchText("");
    setFilter({ query: "", scope: "all", flow: "all", period: { mode: "month", month: "all" }, categories: [], sort: "dateDesc", uncertainOnly: false });
  };

  // Stable, so typing in the search box does not redraw the (memoized) sheet and scope switch.
  const openFilters = useCallback(() => setFiltersOpen(true), []);
  const closeFilters = useCallback(() => setFiltersOpen(false), []);
  const applyFilters = useStableCallback((nextFilter: TransactionFilter) => {
    setFilter({ ...nextFilter, query: searchText });
    setFiltersOpen(false);
  });
  const changeScope = useStableCallback((scope: TransactionFilter["scope"]) => setFilter({ ...filter, scope }));

  useEffect(() => {
    setSearchText(filter.query);
  }, [filter.query]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (searchText !== filter.query) setFilter({ ...filter, query: searchText });
    }, 350);
    return () => clearTimeout(timeout);
  }, [filter, searchText, setFilter]);

  // Built only when what it shows changes: typing in the search box or opening the
  // filter sheet then leaves the (memoized) list alone.
  const listHeader = useMemo(
    () => (
      <>
        <View style={styles.summaryRow}>
          <SummaryTile label={debtScope ? t("Debt out") : t("Cash out")} value={ledgerSummary.spent} color={outColor} icon="arrow-up-circle" masked={totalsHidden} />
          <SummaryTile label={debtScope ? t("Debt in") : t("Cash in")} value={ledgerSummary.earned} color={inColor} icon="arrow-down-circle" masked={totalsHidden} />
        </View>
        <SectionHeader
          title={t(LEDGER_SECTION_TITLE[filter.scope])}
          subtitle={`${t("{{count}} records", { count: ledgerSummary.count })} / ${periodSummary}`}
        />
      </>
    ),
    // The language too: labels are translated at render time.
    [debtScope, filter.scope, inColor, ledgerSummary, outColor, periodSummary, styles, totalsHidden, i18n.language]
  );

  return (
    <View style={common.content}>
      <CollapsingHeader
        chrome={chrome}
        bottomInset={insets.bottom}
        onScrollToTop={scrollToTop}
        block={
          <View style={styles.panel}>
            <SearchBox value={searchText} onChangeText={setSearchText} placeholder={t("Search note, category, event")} onFocusChange={setSearchFocused} />
            <LedgerScopeSwitch value={filter.scope} onChange={changeScope} />
            <FilterButton label={t("Filter")} value={filterSummary} onPress={openFilters} onReset={resetFilters} resetVisible={hasActiveFilters} />
            <BulkActionsToolbar
              selectedCount={selectedIds.length}
              selectedTransactionCount={selectedIds.filter((id) => id > 0).length}
              categoryOptions={categoryOptions}
              onClearSelection={onClearSelection}
              onMoveSelected={onMoveSelected}
              onMarkSelectedImportant={onMarkSelectedImportant}
              onUnmarkSelectedImportant={onUnmarkSelectedImportant}
              onDeleteSelected={onDeleteSelected}
            />
          </View>
        }
      >
        <LedgerList
          transactions={transactions}
          selectedIds={selectedIds}
          busy={busy}
          bottomInset={insets.bottom}
          scrollOffset={scrollOffset}
          totalCount={ledgerSummary.count}
          onLoadMore={onLoadMore}
          header={listHeader}
          onOpenTransaction={onOpenTransaction}
          onToggleSelection={onToggleSelection}
          onScrollOffsetChange={onScrollOffsetChange}
          onScrollEvent={chrome.onScroll}
          topInset={chrome.blockHeight}
          listRef={listRef}
          pullToRefresh
        />
      </CollapsingHeader>
      <TransactionFilterSheet
        visible={filtersOpen}
        filter={filter}
        monthOptions={monthOptions}
        categoryOptions={categoryOptions}
        onClose={closeFilters}
        onApply={applyFilters}
      />
    </View>
  );
}

/** `masked`: the value shows as a mask in a neutral color (the hidden totals); the tile keeps its height. */
export function SummaryTile({ label, value, color, icon, masked }: { label: string; value: number; color: string; icon: IconName; masked?: boolean }) {
  const styles = useLedgerHeaderStyles();
  const theme = useTheme();
  // Solid tints: these tiles sit straight on the page, over the backdrop art.
  const background = softTint(theme, color, theme.colors.background, 0.8);
  return (
    <View style={[styles.summaryItem, { backgroundColor: background }]}>
      <View style={styles.summaryHeader}>
        <View style={[styles.summaryIcon, { backgroundColor: softTint(theme, color, background, 1.2) }]}>
          <Icon name={icon} size={15} color={color} />
        </View>
        <Text style={styles.summaryLabel} numberOfLines={2}>
          {label}
        </Text>
      </View>
      <FitText
        text={maskAmount(formatSignedVnd(value), Boolean(masked))}
        fallback={masked ? undefined : `${compactVnd(value)} VND`}
        size={16}
        minSize={12}
        style={[styles.summaryValue, { color: masked ? theme.colors.muted : color }]}
      />
    </View>
  );
}
