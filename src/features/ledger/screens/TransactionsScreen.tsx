import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { flowLabel, LEDGER_SCOPE_LABEL } from "../../../domain/category";
import { LedgerFilterSummary, Transaction, TransactionFilter } from "../../../domain/types";
import { FilterButton, Icon, SearchBox, useCommonStyles } from "../../../shared/components";
import { formatSignedVnd, monthLabel } from "../../../shared/format";
import { makeStyles, useTheme, withAlpha } from "../../../theme";
import { BulkActionsToolbar } from "../components/BulkActionsToolbar";
import { LedgerList } from "../components/LedgerList";
import { LedgerScopeSwitch } from "../components/LedgerScopeSwitch";
import { sortLabel, TransactionFilterSheet } from "../components/TransactionFilterSheet";

type TransactionsScreenProps = {
  filter: TransactionFilter;
  setFilter: (filter: TransactionFilter) => void;
  monthOptions: string[];
  categoryOptions: string[];
  transactions: Transaction[];
  ledgerSummary: LedgerFilterSummary;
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
      paddingVertical: space.sm,
      flexDirection: "row",
      alignItems: "center",
      gap: space.sm
    },
    summaryIcon: { width: 30, height: 30, borderRadius: radius.round, alignItems: "center", justifyContent: "center" },
    summaryLabel: { color: c.muted, fontSize: type.size.caption, fontFamily: f.bold, textTransform: "uppercase", letterSpacing: type.letterSpacing.wide }
  };
});

export function TransactionsScreen({
  filter,
  setFilter,
  monthOptions,
  categoryOptions,
  transactions,
  ledgerSummary,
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
  onScrollOffsetChange
}: TransactionsScreenProps) {
  const insets = useSafeAreaInsets();
  const styles = useLedgerHeaderStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchText, setSearchText] = useState(filter.query);
  const periodSummary = filter.period.mode === "month" ? monthLabel(filter.period.month) : `${filter.period.startDate} - ${filter.period.endDate}`;
  const categorySummary =
    filter.categories.length === 0 ? "All categories" : filter.categories.length <= 2 ? filter.categories.join(", ") : `${filter.categories.length} categories`;
  const debtScope = filter.scope === "debt";
  const outColor = debtScope ? colors.debtReceivable : colors.expense;
  const inColor = debtScope ? colors.debtPayable : colors.income;
  const filterSummary = [LEDGER_SCOPE_LABEL[filter.scope], flowLabel(filter.flow, filter.scope), periodSummary, categorySummary, sortLabel(filter.sort)].join(" / ");
  const hasActiveFilters =
    filter.query.trim().length > 0 ||
    filter.scope !== "all" ||
    filter.flow !== "all" ||
    filter.period.mode !== "month" ||
    filter.period.month !== "all" ||
    filter.categories.length > 0 ||
    filter.sort !== "dateDesc";
  const resetFilters = () => {
    setSearchText("");
    setFilter({ query: "", scope: "all", flow: "all", period: { mode: "month", month: "all" }, categories: [], sort: "dateDesc" });
  };

  useEffect(() => {
    setSearchText(filter.query);
  }, [filter.query]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (searchText !== filter.query) setFilter({ ...filter, query: searchText });
    }, 350);
    return () => clearTimeout(timeout);
  }, [filter, searchText, setFilter]);

  return (
    <View style={common.content}>
      <View style={styles.panel}>
        <SearchBox value={searchText} onChangeText={setSearchText} placeholder="Search note, category, event" />
        <LedgerScopeSwitch value={filter.scope} onChange={(scope) => setFilter({ ...filter, scope })} />
        <FilterButton label="Filter" value={filterSummary} onPress={() => setFiltersOpen(true)} onReset={resetFilters} resetVisible={hasActiveFilters} />
        <View style={styles.summaryRow}>
          <SummaryTile label={debtScope ? "Debt out" : "Cash out"} value={ledgerSummary.spent} color={outColor} icon="arrow-up-circle" />
          <SummaryTile label={debtScope ? "Debt in" : "Cash in"} value={ledgerSummary.earned} color={inColor} icon="arrow-down-circle" />
        </View>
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
      <TransactionFilterSheet
        visible={filtersOpen}
        filter={filter}
        monthOptions={monthOptions}
        categoryOptions={categoryOptions}
        onClose={() => setFiltersOpen(false)}
        onApply={(nextFilter) => {
          setFilter({ ...nextFilter, query: searchText });
          setFiltersOpen(false);
        }}
      />
      <LedgerList
        transactions={transactions}
        selectedIds={selectedIds}
        busy={busy}
        bottomInset={insets.bottom}
        scrollOffset={scrollOffset}
        onOpenTransaction={onOpenTransaction}
        onToggleSelection={onToggleSelection}
        onScrollOffsetChange={onScrollOffsetChange}
      />
    </View>
  );
}

export function SummaryTile({ label, value, color, icon }: { label: string; value: number; color: string; icon: "arrow-up-circle" | "arrow-down-circle" }) {
  const styles = useLedgerHeaderStyles();
  const common = useCommonStyles();
  const { dark } = useTheme();
  return (
    <View style={[styles.summaryItem, { backgroundColor: withAlpha(color, dark ? 0.14 : 0.09) }]}>
      <View style={[styles.summaryIcon, { backgroundColor: withAlpha(color, dark ? 0.22 : 0.15) }]}>
        <Icon name={icon} size={17} color={color} />
      </View>
      <View style={common.flex}>
        <Text style={styles.summaryLabel}>{label}</Text>
        <Text style={[common.amountNeutral, { color }]} numberOfLines={1} adjustsFontSizeToFit>
          {formatSignedVnd(value)}
        </Text>
      </View>
    </View>
  );
}
