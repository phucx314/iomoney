import { useAccountLook } from "../components/accountLook";
import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { listDebtPaymentNoteSuggestions } from "../../../data/db";
import { BankApp } from "../../../domain/bankApps";
import { Counterparty, DebtDirection, DebtPaymentDraft, DebtPaymentHistory, DebtStatus, DebtSummary, PaymentQrCode } from "../../../domain/types";
import { DebtCounterpartyGroup, DebtListItem, DebtSort, compareDebts, debtListItems, groupDebtsByCounterparty } from "../components/debtGrouping";
import {
  AmountField,
  BottomSheetModal,
  CheckboxRow,
  CounterpartyIcon,
  DateField,
  DetailRow,
  EmptyState,
  Field,
  FilterButton,
  Icon,
  IconButton,
  ListCard,
  PrimaryButton,
  ProgressBar,
  SearchBox,
  SecondaryButton,
  SectionHeader,
  SegmentedControl,
  SelectButton,
  SelectionMark,
  SuggestionChips,
  useCommonStyles
} from "../../../shared/components";
import { approx, compactVnd, formatVnd, formatVndMaybe } from "../../../shared/format";
import { formatMoneyInput, parseMoneyInput } from "../../../shared/moneyInput";
import { makeStyles, ThemeTokens, useTheme } from "../../../theme";
import { PayAccountSheet } from "../components/PaymentQr";
import { SelectionToolbar } from "../components/BulkActionsToolbar";
import { SummaryTile, useLedgerHeaderStyles } from "./TransactionsScreen";
import { remindedAgo } from "./ReminderSheet";
import { canRemind, nameDisambiguators, personLabel } from "../../../domain/people";
import { daysBetweenCsvDates, pickerDateToCsvDate, shortCsvDate } from "../../../shared/date";
import { debtToPay } from "../../../domain/quickPay";
import { debtRequestAmount } from "../../../domain/requestQr";
import { useAfterFirstFrame } from "../../../shared/ui/deferred";
import { t } from "../../../i18n";
import { categoryLabel } from "../../../domain/category";
import type { IconName } from "../../../shared/icons/Icon";

/** "uncertain": debts whose amount is marked "not sure", to find and fix them later. */
type DebtStatusFilter = "active" | "completed" | "all" | "uncertain";
type DebtDirectionFilter = "all" | DebtDirection;
type DebtViewMode = "debt" | "person";

type DebtFilters = {
  viewMode: DebtViewMode;
  status: DebtStatusFilter;
  direction: DebtDirectionFilter;
  sort: DebtSort;
};

type DebtsScreenProps = {
  /** Accounts a payment may be recorded in (closed ones left out; the payment's own stays). */
  accounts: string[];
  debts: DebtSummary[];
  debtPayments: DebtPaymentHistory[];
  busy: boolean;
  paymentDraft: DebtPaymentDraft | null;
  onEditDebt: (debt: DebtSummary) => void;
  onDeleteDebts: (debts: DebtSummary[]) => void;
  /** "Pay all" / "Collect all" on a row: settle what is left of one debt. */
  onQuickSettle: (debts: DebtSummary[], personName: string) => void;
  /** "+" on a person: a new debt with them, prefilled from their latest one. */
  onAddDebtForPerson: (counterpartyId: number) => void;
  onDuplicateDebt: (debt: DebtSummary) => void;
  /** People (for photos, phone numbers and "Reminded ... ago"). */
  counterparties: Counterparty[];
  /** Everyone's payment QR codes: copy an account number where I owe someone. */
  paymentQrCodes: PaymentQrCode[];
  onOpenPerson: (counterpartyId: number) => void;
  onRemindPerson: (counterpartyId: number) => void;
  /**
   * Pay by QR with an amount and note: the account, the person, and the debt it pays (null: none).
   * `amount`: a part payment being typed; `launch`: open this banking app at once.
   */
  onQuickPay: (code: PaymentQrCode, counterpartyId: number, debt: DebtSummary | null, options?: { amount?: number; launch?: BankApp }) => void;
  /** Ask the person to pay back what is left of a debt they owe me (a QR for one of my accounts). */
  onRequestQr: (debt: DebtSummary) => void;
  /** Banking apps offered in the pay sheet (BankApp ids, Settings). */
  bankApps: string[];
  onBankAppsChange: (ids: string[]) => void;
  /** "Add to ledger" on a legacy payment (old payment saved without a ledger row). */
  onAddLegacyToLedger: (payment: DebtPaymentHistory) => void;
  onOpenPayment: (debt: DebtSummary) => void;
  onOpenPaymentEdit: (payment: DebtPaymentHistory) => void;
  onPaymentChange: (draft: DebtPaymentDraft) => void;
  onClosePayment: () => void;
  onSavePayment: () => void;
  directionFilter: DebtDirectionFilter;
  onDirectionFilterChange: (direction: DebtDirectionFilter) => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
  /** The header's eye button: the two totals show as a mask (each debt keeps its amount). */
  totalsHidden: boolean;
};

const STATUS_OPTIONS: DebtStatusFilter[] = ["active", "completed", "all", "uncertain"];
const DIRECTION_OPTIONS: DebtDirectionFilter[] = ["all", "they_owe_me", "i_owe_them"];
const SORT_OPTIONS: DebtSort[] = ["updatedDesc", "createdDesc", "principalDesc", "remainingDesc", "dueAsc"];
const VIEW_MODE_OPTIONS: DebtViewMode[] = ["debt", "person"];
const DEFAULT_DEBT_FILTERS: DebtFilters = { viewMode: "person", status: "active", direction: "all", sort: "createdDesc" };
/** Rows drawn in the tab's first frame; the rest follow right after, in the background. */
const FIRST_PAINT_ROWS = 8;

export function DebtsScreen({
  accounts,
  debts,
  debtPayments,
  busy,
  paymentDraft,
  onEditDebt,
  onDeleteDebts,
  onQuickSettle,
  onAddDebtForPerson,
  onDuplicateDebt,
  counterparties,
  paymentQrCodes,
  onOpenPerson,
  onRemindPerson,
  onQuickPay,
  onRequestQr,
  bankApps,
  onBankAppsChange,
  onAddLegacyToLedger,
  onOpenPayment,
  onOpenPaymentEdit,
  onPaymentChange,
  onClosePayment,
  onSavePayment,
  directionFilter,
  onDirectionFilterChange,
  scrollOffset,
  onScrollOffsetChange,
  totalsHidden
}: DebtsScreenProps) {
  const look = useAccountLook();
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const common = useCommonStyles();
  const headerStyles = useLedgerHeaderStyles();
  const theme = useTheme();
  const { colors, space } = theme;
  const scrollRef = useRef<ScrollView>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState<DebtFilters>({ ...DEFAULT_DEBT_FILTERS, direction: directionFilter });
  const [draftFilters, setDraftFilters] = useState<DebtFilters>(filters);
  const [searchText, setSearchText] = useState("");
  const [query, setQuery] = useState("");
  const [paymentNoteSuggestions, setPaymentNoteSuggestions] = useState<string[]>([]);
  const [paymentAmountText, setPaymentAmountText] = useState("");
  const [selectedDebtIds, setSelectedDebtIds] = useState<number[]>([]);
  const [expandedDebtIds, setExpandedDebtIds] = useState<number[]>([]);
  const [expandedCounterpartyKeys, setExpandedCounterpartyKeys] = useState<string[]>([]);
  const selectedDebtSet = useMemo(() => new Set(selectedDebtIds), [selectedDebtIds]);
  const selectedDebts = useMemo(() => debts.filter((debt) => selectedDebtSet.has(debt.id)), [debts, selectedDebtSet]);
  const selectionMode = selectedDebtIds.length > 0;
  const selectedPaymentDebt = paymentDraft ? debts.find((debt) => debt.id === paymentDraft.debtId) : null;
  const peopleById = useMemo(() => new Map(counterparties.map((person) => [person.id, person])), [counterparties]);
  // "Minh · …286" when two people share a name (domain/people.ts).
  const nameExtras = useMemo(() => nameDisambiguators(counterparties), [counterparties]);
  const nameOf = (counterpartyId: number, fallback: string) => {
    const person = peopleById.get(counterpartyId);
    return person ? personLabel(person, nameExtras) : fallback;
  };
  // Every open debt per person, whatever the filters show: settle-all and reminders use these.
  const openDebtsByPerson = useMemo(() => {
    const map = new Map<number, DebtSummary[]>();
    for (const debt of debts) {
      if (debt.deletedAt || debt.remainingAmount <= 0) continue;
      map.set(debt.counterpartyId, [...(map.get(debt.counterpartyId) ?? []), debt]);
    }
    return map;
  }, [debts]);
  // People I owe who have a saved account or QR: their ids, and their codes.
  const payCodesByPerson = useMemo(() => {
    const byUid = new Map<string, PaymentQrCode[]>();
    for (const code of paymentQrCodes) byUid.set(code.counterpartyUid, [...(byUid.get(code.counterpartyUid) ?? []), code]);
    const map = new Map<number, PaymentQrCode[]>();
    for (const [personId, open] of openDebtsByPerson) {
      const codes = byUid.get(peopleById.get(personId)?.uid ?? "");
      if (codes && open.some((debt) => debt.direction === "i_owe_them")) map.set(personId, codes);
    }
    return map;
  }, [openDebtsByPerson, paymentQrCodes, peopleById]);
  // `debt`: what "Pay by QR" pays; the person's oldest open debt to them when not chosen.
  // `amount`: the part payment typed in the payment sheet, instead of what is left.
  const [payTarget, setPayTarget] = useState<{ personName: string; codes: PaymentQrCode[]; counterpartyId: number; debt: DebtSummary | null; amount?: number } | null>(null);
  const openPayAccount = useCallback(
    (codes: PaymentQrCode[], personName: string, counterpartyId: number, debt?: DebtSummary, amount?: number) =>
      setPayTarget({ codes, personName, counterpartyId, debt: debt ?? debtToPay(debts, counterpartyId), amount }),
    [debts]
  );
  const filterSummary = [viewModeLabel(filters.viewMode), statusLabel(filters.status), directionLabel(directionFilter), sortLabel(filters.sort)].join(" / ");
  const hasActiveFilters =
    query.trim().length > 0 ||
    searchText.trim().length > 0 ||
    filters.viewMode !== DEFAULT_DEBT_FILTERS.viewMode ||
    filters.status !== DEFAULT_DEBT_FILTERS.status ||
    directionFilter !== DEFAULT_DEBT_FILTERS.direction ||
    filters.sort !== DEFAULT_DEBT_FILTERS.sort;
  const paymentsByDebtId = useMemo(() => {
    const grouped = new Map<number, DebtPaymentHistory[]>();
    for (const payment of debtPayments) {
      grouped.set(payment.debtId, [...(grouped.get(payment.debtId) ?? []), payment]);
    }
    return grouped;
  }, [debtPayments]);
  const totals = useMemo(
    () =>
      debts.reduce(
        (acc, debt) => {
          if (debt.direction === "they_owe_me") acc.owedToMe += debt.remainingAmount;
          else acc.iOwe += debt.remainingAmount;
          return acc;
        },
        { owedToMe: 0, iOwe: 0 }
      ),
    [debts]
  );
  const visibleDebts = useMemo(() => {
    const cleanQuery = query.trim().toLowerCase();
    return debts.filter((debt) => {
      const statusMatch =
        filters.status === "all" ||
        (filters.status === "active" && debt.status !== "settled") ||
        (filters.status === "completed" && debt.status === "settled") ||
        (filters.status === "uncertain" && Boolean(debt.amountUncertain));
      const directionMatch = directionFilter === "all" || debt.direction === directionFilter;
      const queryMatch =
        !cleanQuery ||
        debt.counterpartyName.toLowerCase().includes(cleanQuery) ||
        debt.note.toLowerCase().includes(cleanQuery) ||
        debt.status.toLowerCase().includes(cleanQuery);
      return statusMatch && directionMatch && queryMatch;
    }).sort((a, b) => compareDebts(a, b, filters.sort));
  }, [debts, directionFilter, filters, query]);
  const visibleGroups = useMemo(() => groupDebtsByCounterparty(visibleDebts, filters.sort), [visibleDebts, filters.sort]);

  useEffect(() => {
    setFilters((current) => ({ ...current, direction: directionFilter }));
  }, [directionFilter]);

  useEffect(() => {
    const timeout = setTimeout(() => setQuery(searchText), 350);
    return () => clearTimeout(timeout);
  }, [searchText]);

  useEffect(() => {
    const timeout = setTimeout(() => scrollRef.current?.scrollTo({ y: scrollOffset, animated: false }), 0);
    return () => clearTimeout(timeout);
  }, [scrollOffset]);

  useEffect(() => {
    if (!paymentDraft) {
      setPaymentNoteSuggestions([]);
      return;
    }
    const query = paymentDraft.note.trim();
    const timeout = setTimeout(() => {
      listDebtPaymentNoteSuggestions(query)
        .then(setPaymentNoteSuggestions)
        .catch(() => setPaymentNoteSuggestions([]));
    }, 250);
    return () => clearTimeout(timeout);
  }, [paymentDraft?.note]);

  useEffect(() => {
    if (paymentDraft) setPaymentAmountText(formatMoneyInput(paymentDraft.amount));
    else setPaymentAmountText("");
  }, [Boolean(paymentDraft), paymentDraft?.id, paymentDraft?.debtId]);

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    onScrollOffsetChange(event.nativeEvent.contentOffset.y);
  };

  // Stable, so the memoized list and its rows skip renders that do not concern them
  // (a keystroke in the payment sheet, the sheet opening or closing).
  const toggleDebtSelection = useCallback((debtId: number) => {
    setSelectedDebtIds((selected) =>
      selected.includes(debtId) ? selected.filter((selectedId) => selectedId !== debtId) : [...selected, debtId]
    );
  }, []);
  const toggleDebtHistory = useCallback((debtId: number) => {
    setExpandedDebtIds((expanded) => (expanded.includes(debtId) ? expanded.filter((id) => id !== debtId) : [...expanded, debtId]));
  }, []);
  const toggleCounterpartyGroup = useCallback((key: string) => {
    setExpandedCounterpartyKeys((expanded) => (expanded.includes(key) ? expanded.filter((id) => id !== key) : [...expanded, key]));
  }, []);
  const toggleCounterpartySelection = useCallback((group: DebtCounterpartyGroup) => {
    const groupIds = group.debts.map((debt) => debt.id);
    setSelectedDebtIds((selected) => {
      const allSelected = groupIds.every((id) => selected.includes(id));
      if (allSelected) return selected.filter((id) => !groupIds.includes(id));
      return Array.from(new Set([...selected, ...groupIds]));
    });
  }, []);

  const applyFilters = () => {
    setFilters(draftFilters);
    onDirectionFilterChange(draftFilters.direction);
    setSelectedDebtIds([]);
    setExpandedCounterpartyKeys([]);
    setFiltersOpen(false);
  };

  const openFilters = () => {
    setDraftFilters({ ...filters, direction: directionFilter });
    setFiltersOpen(true);
  };
  const resetFiltersNow = () => {
    setSearchText("");
    setQuery("");
    setFilters(DEFAULT_DEBT_FILTERS);
    setDraftFilters(DEFAULT_DEBT_FILTERS);
    onDirectionFilterChange(DEFAULT_DEBT_FILTERS.direction);
    setSelectedDebtIds([]);
    setExpandedCounterpartyKeys([]);
  };

  return (
    <LegacyPaymentAction.Provider value={onAddLegacyToLedger}>
    <View style={common.content}>
      <View style={headerStyles.panel}>
        <SearchBox value={searchText} onChangeText={setSearchText} placeholder={t("Search counterparty or note")} />
        <FilterButton label={t("Filter")} value={filterSummary} onPress={openFilters} onReset={resetFiltersNow} resetVisible={hasActiveFilters} />
        {selectionMode ? (
          <SelectionToolbar count={selectedDebtIds.length} onClear={() => setSelectedDebtIds([])}>
            {selectedDebts.length === 1 ? (
              <IconButton
                icon="copy"
                label={t("Duplicate debt")}
                color={colors.accent}
                style={styles.toolbarButton}
                onPress={() => {
                  setSelectedDebtIds([]);
                  onDuplicateDebt(selectedDebts[0]);
                }}
              />
            ) : null}
            {selectedDebts.length === 1 ? (
              <IconButton
                icon="edit"
                label={t("Edit debt")}
                color={colors.accent}
                style={styles.toolbarButton}
                onPress={() => {
                  setSelectedDebtIds([]);
                  onEditDebt(selectedDebts[0]);
                }}
              />
            ) : null}
            <IconButton
              icon="trash"
              label={t("Delete selected debts")}
              color={colors.danger}
              style={styles.toolbarButton}
              onPress={() => {
                onDeleteDebts(selectedDebts);
                setSelectedDebtIds([]);
              }}
            />
          </SelectionToolbar>
        ) : null}
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[common.contentPad, { paddingBottom: space.pageBottom + insets.bottom }]}
        onScroll={handleScroll}
        scrollEventThrottle={100}
      >
        <View style={headerStyles.summaryRow}>
          <SummaryTile label={t("People owe me")} value={totals.owedToMe} color={colors.debtReceivable} icon="owed-to-me" masked={totalsHidden} />
          <SummaryTile label={t("I owe them")} value={-totals.iOwe} color={colors.debtPayable} icon="owed-by-me" masked={totalsHidden} />
        </View>

        <SectionHeader
          title={filters.viewMode === "person" ? t("By person") : t("Debts and loans")}
          subtitle={`${t("{{count}} records", { count: visibleDebts.length })} / ${statusLabel(filters.status).toLowerCase()}`}
        />
        <DebtList
          viewMode={filters.viewMode}
          debts={debts}
          visibleDebts={visibleDebts}
          visibleGroups={visibleGroups}
          selectedDebtSet={selectedDebtSet}
          selectionMode={selectionMode}
          expandedCounterpartyKeys={expandedCounterpartyKeys}
          expandedDebtIds={expandedDebtIds}
          paymentsByDebtId={paymentsByDebtId}
          peopleById={peopleById}
          nameExtras={nameExtras}
          openDebtsByPerson={openDebtsByPerson}
          firstPaintOnly={scrollOffset < 300}
          onToggleGroup={toggleCounterpartyGroup}
          onSelectGroup={toggleCounterpartySelection}
          onToggleDebtSelection={toggleDebtSelection}
          onToggleDebtHistory={toggleDebtHistory}
          onOpenPayment={onOpenPayment}
          onOpenPaymentEdit={onOpenPaymentEdit}
          onQuickSettle={onQuickSettle}
          onAddDebtForPerson={onAddDebtForPerson}
          onOpenPerson={onOpenPerson}
          onRemindPerson={onRemindPerson}
          payCodesByPerson={payCodesByPerson}
          onPayAccount={openPayAccount}
          onDeleteDebts={onDeleteDebts}
        />
      </ScrollView>

      <PayAccountSheet
        target={payTarget}
        onClose={() => setPayTarget(null)}
        onPay={payTarget ? (code) => onQuickPay(code, payTarget.counterpartyId, payTarget.debt, { amount: payTarget.amount }) : undefined}
        bankApps={bankApps}
        onBankAppsChange={onBankAppsChange}
        onOpenApp={payTarget ? (code, app) => onQuickPay(code, payTarget.counterpartyId, payTarget.debt, { amount: payTarget.amount, launch: app }) : undefined}
      />
      <DebtFilterSheet visible={filtersOpen} filters={draftFilters} onChange={setDraftFilters} onClose={() => setFiltersOpen(false)} onApply={applyFilters} />

      <BottomSheetModal
        visible={Boolean(paymentDraft)}
        title={t("Debt details")}
        onClose={onClosePayment}
        footer={
          selectedPaymentDebt?.status === "settled" && !paymentDraft?.id ? (
            <SecondaryButton icon="close" text={t("Close")} onPress={onClosePayment} />
          ) : (
            <>
              <SecondaryButton icon="close" text={t("Cancel")} onPress={onClosePayment} />
              <PrimaryButton icon="check" text={t("Save payment")} onPress={onSavePayment} disabled={busy || !paymentDraft?.amount} />
            </>
          )
        }
      >
        {paymentDraft && selectedPaymentDebt ? (
          <>
            <View style={styles.detailHero}>
              <CounterpartyIcon
                type={selectedPaymentDebt.counterpartyType}
                color={debtTone(theme, selectedPaymentDebt)}
                badge={debtArrowIcon(selectedPaymentDebt)}
                size={54}
                photoUri={peopleById.get(selectedPaymentDebt.counterpartyId)?.avatarUri}
                name={selectedPaymentDebt.counterpartyName}
              />
              <View style={common.flex}>
                {/* The person opens their contact page (the details close first). */}
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel={t("About {{name}}", { name: selectedPaymentDebt.counterpartyName })}
                  onPress={() => {
                    const counterpartyId = selectedPaymentDebt.counterpartyId;
                    onClosePayment();
                    onOpenPerson(counterpartyId);
                  }}
                >
                  <Text style={styles.detailTitle}>{nameOf(selectedPaymentDebt.counterpartyId, selectedPaymentDebt.counterpartyName)}</Text>
                </Pressable>
                <Text style={common.rowMeta}>{selectedPaymentDebt.direction === "they_owe_me" ? t("They owe you") : t("You owe them")}</Text>
              </View>
              {selectedPaymentDebt.direction === "i_owe_them" && payCodesByPerson.has(selectedPaymentDebt.counterpartyId) ? (
                <IconButton
                  icon="copy"
                  label={t("Copy account")}
                  color={colors.accent}
                  onPress={() =>
                    openPayAccount(
                      payCodesByPerson.get(selectedPaymentDebt.counterpartyId) ?? [],
                      nameOf(selectedPaymentDebt.counterpartyId, selectedPaymentDebt.counterpartyName),
                      selectedPaymentDebt.counterpartyId,
                      selectedPaymentDebt.remainingAmount > 0 ? selectedPaymentDebt : undefined,
                      // The part payment being typed (a new one), paid instead of what is left.
                      !paymentDraft.id && paymentDraft.amount > 0 ? paymentDraft.amount : undefined
                    )
                  }
                />
              ) : null}
              {debtRequestAmount(selectedPaymentDebt) > 0 ? (
                <IconButton
                  icon="qr"
                  label={t("Request with QR")}
                  color={colors.accent}
                  onPress={() => onRequestQr(selectedPaymentDebt)}
                />
              ) : null}
              {canRemind(selectedPaymentDebt.counterpartyId, debts) ? (
                <IconButton icon="bell" label={t("Remind {{name}}", { name: nameOf(selectedPaymentDebt.counterpartyId, selectedPaymentDebt.counterpartyName) })} color={colors.accent} onPress={() => onRemindPerson(selectedPaymentDebt.counterpartyId)} />
              ) : null}
            </View>
            <View>
              <DetailRow label={t("Principal")} value={formatVndMaybe(selectedPaymentDebt.principal, selectedPaymentDebt.amountUncertain)} />
              <DetailRow label={t("Paid")} value={formatVnd(selectedPaymentDebt.paidAmount)} />
              <DetailRow
                label={t("Remaining")}
                value={formatVndMaybe(selectedPaymentDebt.remainingAmount, selectedPaymentDebt.amountUncertain)}
                valueStyle={selectedPaymentDebt.direction === "they_owe_me" ? common.amountDebtReceivable : common.amountDebtPayable}
              />
              <DetailRow label={t("Status")} value={statusLabelFromDebt(selectedPaymentDebt.status)} />
              <DetailRow label={t("Start date")} value={selectedPaymentDebt.date} />
              <DetailRow label={t("Due date")} value={selectedPaymentDebt.dueDate || "-"} />
              <DetailRow label={t("Note")} value={selectedPaymentDebt.note || "-"} />
            </View>
            {selectedPaymentDebt.status !== "settled" || paymentDraft.id ? (
              <>
                <AmountField
                  label={t("Payment amount")}
                  value={paymentAmountText}
                  sign={<Icon name={debtPaymentArrowIcon(selectedPaymentDebt)} size={18} color={debtTone(theme, selectedPaymentDebt)} />}
                  onChangeText={(value) => {
                    setPaymentAmountText(value);
                    onPaymentChange({ ...paymentDraft, amount: Math.abs(parseMoneyInput(value)) });
                  }}
                  onBlur={() => setPaymentAmountText(formatMoneyInput(paymentDraft.amount))}
                  calculatorValue={paymentDraft.amount}
                  onCalculatorApply={(amount) => {
                    setPaymentAmountText(formatMoneyInput(amount));
                    onPaymentChange({ ...paymentDraft, amount });
                  }}
                />
                <DateField label={t("Date")} value={paymentDraft.date} onChange={(date) => onPaymentChange({ ...paymentDraft, date })} />
                <Field label={t("Note")} value={paymentDraft.note} onChangeText={(note) => onPaymentChange({ ...paymentDraft, note })} />
                <SuggestionChips items={paymentNoteSuggestions} onPick={(note) => onPaymentChange({ ...paymentDraft, note })} />
                <SelectButton
                  title={t("Account")}
                  value={paymentDraft.account}
                  {...look.picker(Array.from(new Set([paymentDraft.account, ...accounts].filter(Boolean))), (account) => onPaymentChange({ ...paymentDraft, account }))}
                />
                <Text style={common.hint}>
                  {selectedPaymentDebt?.kind === "deferred"
                    ? t(selectedPaymentDebt.direction === "they_owe_me" ? "Saved in your ledger as income / {{category}} on this date." : "Saved in your ledger as expense / {{category}} on this date.", { category: categoryLabel(selectedPaymentDebt.category ?? "Other") })
                    : t("Saved in your ledger as debt money: it moves this account, but is not income or expense.")}
                </Text>
              </>
            ) : null}
          </>
        ) : null}
      </BottomSheetModal>
    </View>
    </LegacyPaymentAction.Provider>
  );
}

type DebtListProps = {
  viewMode: DebtViewMode;
  debts: DebtSummary[];
  visibleDebts: DebtSummary[];
  visibleGroups: DebtCounterpartyGroup[];
  selectedDebtSet: Set<number>;
  selectionMode: boolean;
  expandedCounterpartyKeys: string[];
  expandedDebtIds: number[];
  paymentsByDebtId: Map<number, DebtPaymentHistory[]>;
  peopleById: Map<number, Counterparty>;
  nameExtras: ReturnType<typeof nameDisambiguators>;
  openDebtsByPerson: Map<number, DebtSummary[]>;
  /** Draw only the first rows in the tab's first frame (when it opens near the top). */
  firstPaintOnly: boolean;
  onToggleGroup: (key: string) => void;
  onSelectGroup: (group: DebtCounterpartyGroup) => void;
  onToggleDebtSelection: (debtId: number) => void;
  onToggleDebtHistory: (debtId: number) => void;
  onOpenPayment: (debt: DebtSummary) => void;
  onOpenPaymentEdit: (payment: DebtPaymentHistory) => void;
  onQuickSettle: (debts: DebtSummary[], personName: string) => void;
  onAddDebtForPerson: (counterpartyId: number) => void;
  onOpenPerson: (counterpartyId: number) => void;
  onRemindPerson: (counterpartyId: number) => void;
  payCodesByPerson: Map<number, PaymentQrCode[]>;
  onPayAccount: (codes: PaymentQrCode[], personName: string, counterpartyId: number) => void;
  /** "Delete group": every debt of a split, after a confirmation. */
  onDeleteDebts: (debts: DebtSummary[]) => void;
};

/** The debt rows, memoized: the payment sheet and the screen's other state do not redraw them. */
const DebtList = memo(function DebtList({
  viewMode,
  debts,
  visibleDebts,
  visibleGroups,
  selectedDebtSet,
  selectionMode,
  expandedCounterpartyKeys,
  expandedDebtIds,
  paymentsByDebtId,
  peopleById,
  nameExtras,
  openDebtsByPerson,
  firstPaintOnly,
  onToggleGroup,
  onSelectGroup,
  onToggleDebtSelection,
  onToggleDebtHistory,
  onOpenPayment,
  onOpenPaymentEdit,
  onQuickSettle,
  onAddDebtForPerson,
  onOpenPerson,
  onRemindPerson,
  payCodesByPerson,
  onPayAccount,
  onDeleteDebts
}: DebtListProps) {
  // Opening the tab draws the rows on screen first and the rest right after, as a
  // low-priority render, so the tab switch is not held up by rows below the fold.
  const allRows = useAfterFirstFrame(firstPaintOnly);
  const limit = allRows ? Infinity : FIRST_PAINT_ROWS;
  const nameOf = (counterpartyId: number, fallback: string) => {
    const person = peopleById.get(counterpartyId);
    return person ? personLabel(person, nameExtras) : fallback;
  };
  return (
    <ListCard>
      {visibleDebts.length === 0 ? (
        <EmptyState variant="debts" title={t("No matching debts")} text={t("Lend or borrow from the add button, or change the filters.")} />
      ) : null}
      {viewMode === "person"
        ? visibleGroups.slice(0, limit).map((group, index) => (
            <CounterpartyDebtGroupRow
              key={group.key}
              group={group}
              last={index === visibleGroups.length - 1}
              selectedDebtSet={selectedDebtSet}
              selectionMode={selectionMode}
              expanded={expandedCounterpartyKeys.includes(group.key)}
              expandedDebtIds={expandedDebtIds}
              paymentsByDebtId={paymentsByDebtId}
              onToggleGroup={onToggleGroup}
              onSelectGroup={onSelectGroup}
              onDebtPress={onOpenPayment}
              onDebtLongPress={onToggleDebtSelection}
              onQuickSettle={onQuickSettle}
              onAddDebtForPerson={onAddDebtForPerson}
              person={peopleById.get(group.debts[0].counterpartyId)}
              displayName={nameOf(group.debts[0].counterpartyId, group.counterpartyName)}
              remindable={canRemind(group.debts[0].counterpartyId, debts)}
              allOpenDebts={openDebtsByPerson.get(group.debts[0].counterpartyId) ?? NO_DEBTS}
              onOpenPerson={onOpenPerson}
              onRemindPerson={onRemindPerson}
              payCodes={payCodesByPerson.get(group.debts[0].counterpartyId)}
              onPayAccount={onPayAccount}
              onToggleDebtHistory={onToggleDebtHistory}
              onOpenPaymentEdit={onOpenPaymentEdit}
            />
          ))
        : debtListItems(visibleDebts).slice(0, limit).map((item, index, items) =>
            item.type === "split" ? (
              <SplitGroupRow
                key={item.key}
                item={item}
                allDebts={debts}
                last={index === items.length - 1}
                expanded={expandedCounterpartyKeys.includes(item.key)}
                selectedDebtSet={selectedDebtSet}
                selectionMode={selectionMode}
                nameOf={nameOf}
                peopleById={peopleById}
                onToggle={() => onToggleGroup(item.key)}
                onToggleDebtSelection={onToggleDebtSelection}
                onOpenPayment={onOpenPayment}
                onQuickSettle={onQuickSettle}
                onRemindPerson={onRemindPerson}
                onDeleteDebts={onDeleteDebts}
              />
            ) : (
              <DebtListRow
                key={item.key}
                debt={item.debt}
                last={index === items.length - 1}
                selectedDebtSet={selectedDebtSet}
                selectionMode={selectionMode}
                paymentsByDebtId={paymentsByDebtId}
                expandedDebtIds={expandedDebtIds}
                peopleById={peopleById}
                nameOf={nameOf}
                onToggleDebtHistory={onToggleDebtHistory}
                onOpenPaymentEdit={onOpenPaymentEdit}
                onToggleDebtSelection={onToggleDebtSelection}
                onOpenPayment={onOpenPayment}
                onQuickSettle={onQuickSettle}
              />
            )
          )}
    </ListCard>
  );
});

/** A debt on its own in the "By debt" list. */
function DebtListRow({
  debt,
  last,
  selectedDebtSet,
  selectionMode,
  paymentsByDebtId,
  expandedDebtIds,
  peopleById,
  nameOf,
  onToggleDebtHistory,
  onOpenPaymentEdit,
  onToggleDebtSelection,
  onOpenPayment,
  onQuickSettle
}: {
  debt: DebtSummary;
  last: boolean;
  selectedDebtSet: Set<number>;
  selectionMode: boolean;
  paymentsByDebtId: Map<number, DebtPaymentHistory[]>;
  expandedDebtIds: number[];
  peopleById: Map<number, Counterparty>;
  nameOf: (counterpartyId: number, fallback: string) => string;
  onToggleDebtHistory: (debtId: number) => void;
  onOpenPaymentEdit: (payment: DebtPaymentHistory) => void;
  onToggleDebtSelection: (debtId: number) => void;
  onOpenPayment: (debt: DebtSummary) => void;
  onQuickSettle: (debts: DebtSummary[], personName: string) => void;
}) {
  return (
            <DebtRow
              key={debt.id}
              debt={debt}
              last={last}
              selected={selectedDebtSet.has(debt.id)}
              selectionMode={selectionMode}
              payments={paymentsByDebtId.get(debt.id) ?? []}
              expanded={expandedDebtIds.includes(debt.id)}
              onToggleHistory={() => onToggleDebtHistory(debt.id)}
              onOpenPaymentEdit={onOpenPaymentEdit}
              onLongPress={() => onToggleDebtSelection(debt.id)}
              onPress={() => {
                if (selectionMode) onToggleDebtSelection(debt.id);
                else onOpenPayment(debt);
              }}
              onQuickSettle={() => onQuickSettle([debt], nameOf(debt.counterpartyId, debt.counterpartyName))}
              onPartialPayment={() => onOpenPayment(debt)}
              photoUri={peopleById.get(debt.counterpartyId)?.avatarUri}
              displayName={nameOf(debt.counterpartyId, debt.counterpartyName)}
            />
  );
}

/**
 * One amount split between several people ("Electricity 12 · 2 of 4 paid"): one row, opened to
 * each person's debt, with Remind for those who have not paid. Each debt is still its own: paid,
 * edited and deleted alone; "Delete group" deletes them all after a confirmation.
 */
function SplitGroupRow({
  item,
  allDebts,
  last,
  expanded,
  selectedDebtSet,
  selectionMode,
  nameOf,
  peopleById,
  onToggle,
  onToggleDebtSelection,
  onOpenPayment,
  onQuickSettle,
  onRemindPerson,
  onDeleteDebts
}: {
  item: Extract<DebtListItem, { type: "split" }>;
  /** Every debt, for the whole split (the list may be filtered) and who can be reminded. */
  allDebts: DebtSummary[];
  last: boolean;
  expanded: boolean;
  selectedDebtSet: Set<number>;
  selectionMode: boolean;
  nameOf: (counterpartyId: number, fallback: string) => string;
  peopleById: Map<number, Counterparty>;
  onToggle: () => void;
  onToggleDebtSelection: (debtId: number) => void;
  onOpenPayment: (debt: DebtSummary) => void;
  onQuickSettle: (debts: DebtSummary[], personName: string) => void;
  onRemindPerson: (counterpartyId: number) => void;
  onDeleteDebts: (debts: DebtSummary[]) => void;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const theme = useTheme();
  const { colors } = theme;
  const first = item.debts[0];
  const owedToMe = first.direction === "they_owe_me";
  const tone = debtTone(theme, first);
  const today = pickerDateToCsvDate(new Date());
  const title = first.note.trim() || t("Split");
  const whole = allDebts.filter((debt) => debt.groupId === item.groupId && !debt.deletedAt);
  const someSelected = item.debts.some((debt) => selectedDebtSet.has(debt.id));
  const allSelected = item.debts.every((debt) => selectedDebtSet.has(debt.id));
  const meta = [
    t("{{paid}} of {{count}} paid", { paid: item.settledCount, count: item.debts.length }),
    t("Total {{amount}}", { amount: formatVnd(item.principal) }),
    first.date ? shortCsvDate(first.date, today) : null
  ]
    .filter(Boolean)
    .join(" / ");
  const toggleSelection = () => item.debts.forEach((debt) => (allSelected || !selectedDebtSet.has(debt.id) ? onToggleDebtSelection(debt.id) : undefined));
  return (
    <View style={!last && styles.rowDivider}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={[title, formatVnd(item.remaining), meta].join(", ")}
        style={({ pressed }) => [styles.groupRow, someSelected && styles.selected, pressed && !someSelected && styles.pressed]}
        onPress={selectionMode ? toggleSelection : onToggle}
        onLongPress={toggleSelection}
      >
        <View style={styles.groupTop}>
          {selectionMode ? <SelectionMark selected={allSelected} /> : null}
          <View style={[styles.splitMark, { backgroundColor: owedToMe ? colors.debtReceivableSoft : colors.debtPayableSoft }]}>
            <Icon name="people" size={20} color={tone} />
          </View>
          <View style={styles.groupText}>
            <RowHeader name={title} amount={formatVnd(item.remaining)} color={tone} />
            <Text style={styles.rowMeta} numberOfLines={2}>
              {meta}
            </Text>
            <ProgressBar ratio={item.principal > 0 ? Math.min(1, 1 - item.remaining / item.principal) : 0} color={tone} style={styles.progress} />
          </View>
          <View style={styles.chevron}>
            <Icon name={expanded ? "chevron-up" : "chevron-down"} size={17} color={colors.subtle} />
          </View>
        </View>
      </Pressable>
      {expanded ? (
        <View style={styles.groupChildren}>
          <View style={styles.childList}>
            {item.debts.map((debt, index) => {
              const name = nameOf(debt.counterpartyId, debt.counterpartyName);
              const open = debt.remainingAmount > 0;
              const settleText = owedToMe ? t("Collect all") : t("Pay all");
              const remindable = open && canRemind(debt.counterpartyId, allDebts);
              const status = open ? statusLabelFromDebt(debt.status) : t("Paid");
              return (
                <View key={debt.id} style={index < item.debts.length - 1 ? styles.childDivider : null}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={[name, formatVnd(debt.remainingAmount), status].join(", ")}
                    style={({ pressed }) => [styles.childRow, selectedDebtSet.has(debt.id) && styles.selected, pressed && styles.pressed]}
                    onPress={() => (selectionMode ? onToggleDebtSelection(debt.id) : onOpenPayment(debt))}
                    onLongPress={() => onToggleDebtSelection(debt.id)}
                  >
                    {selectionMode ? <SelectionMark selected={selectedDebtSet.has(debt.id)} /> : null}
                    <CounterpartyIcon type={debt.counterpartyType} color={tone} size={30} photoUri={peopleById.get(debt.counterpartyId)?.avatarUri} name={debt.counterpartyName} />
                    <View style={common.flex}>
                      <View style={styles.rowHeader}>
                        <Text style={[styles.childTitle, styles.rowName]} numberOfLines={2}>
                          {name}
                        </Text>
                        <Text style={[styles.childAmount, { color: open ? tone : colors.muted }]} numberOfLines={1}>
                          {formatVnd(open ? debt.remainingAmount : debt.principal)}
                        </Text>
                      </View>
                      <Text style={styles.rowMeta}>{status}</Text>
                      {open && !selectionMode ? (
                        <View style={styles.actionRow}>
                          {remindable ? <ActionPill icon="bell" text={t("Remind")} color={colors.accent} accessibilityLabel={t("Remind {{name}}", { name })} onPress={() => onRemindPerson(debt.counterpartyId)} /> : null}
                          <ActionPill icon="check" text={settleText} color={tone} accessibilityLabel={`${settleText}: ${name}`} onPress={() => onQuickSettle([debt], name)} />
                        </View>
                      ) : null}
                    </View>
                  </Pressable>
                </View>
              );
            })}
          </View>
          {!selectionMode ? (
            <View style={styles.splitFooter}>
              <ActionPill icon="trash" text={t("Delete group")} color={colors.dangerText} accessibilityLabel={t("Delete the {{count}} debts of {{name}}", { count: whole.length, name: title })} onPress={() => onDeleteDebts(whole)} />
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const NO_DEBTS: DebtSummary[] = [];

function DebtRow({
  debt,
  last,
  selected,
  selectionMode,
  onLongPress,
  onPress,
  onToggleHistory,
  onOpenPaymentEdit,
  payments,
  expanded,
  onQuickSettle,
  onPartialPayment,
  photoUri,
  displayName
}: {
  photoUri?: string | null;
  /** The person's name as listed ("Minh · …286" for same-name people). */
  displayName?: string;
  debt: DebtSummary;
  last: boolean;
  selected: boolean;
  selectionMode: boolean;
  onLongPress: () => void;
  onPress: () => void;
  onQuickSettle: () => void;
  onPartialPayment: () => void;
  onToggleHistory: () => void;
  onOpenPaymentEdit: (payment: DebtPaymentHistory) => void;
  payments: DebtPaymentHistory[];
  expanded: boolean;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const theme = useTheme();
  const tone = debtTone(theme, debt);
  const progress = debt.principal > 0 ? Math.min(1, debt.paidAmount / debt.principal) : 0;
  const metaParts = [debt.note || null, debt.direction === "they_owe_me" ? t("Owes me") : t("I owe them"), statusLabelFromDebt(debt.status), debt.dueDate || t("No due date")].filter(Boolean);
  return (
    <View style={!last && styles.rowDivider}>
      <Pressable
        style={({ pressed }) => [styles.debtRow, selected && styles.selected, pressed && !selected && styles.pressed]}
        onPress={onPress}
        onLongPress={onLongPress}
      >
        {selectionMode ? <SelectionMark selected={selected} /> : null}
        <CounterpartyIcon type={debt.counterpartyType} color={tone} badge={debtArrowIcon(debt)} size={42} photoUri={photoUri} name={debt.counterpartyName} />
        <View style={common.flex}>
          <RowHeader name={displayName ?? debt.counterpartyName} amount={formatVndMaybe(debt.remainingAmount, debt.amountUncertain)} color={tone} />
          <Text style={styles.rowMeta} numberOfLines={2}>
            {metaParts.join(" / ")}
          </Text>
          <ProgressBar ratio={progress} color={tone} style={styles.progress} />
          {!selectionMode && debt.remainingAmount > 0 ? (
            <Pressable
              accessibilityLabel={`${debt.direction === "they_owe_me" ? t("Collect all") : t("Pay all")}. ${t("Long press to pay part.")}`}
              style={({ pressed }) => [styles.settlePill, { borderColor: tone }, pressed && styles.pressed]}
              onPress={(event) => {
                event.stopPropagation();
                onQuickSettle();
              }}
              onLongPress={(event) => {
                event.stopPropagation();
                onPartialPayment();
              }}
            >
              <Icon name="check" size={13} color={tone} />
              <Text style={[styles.settlePillText, { color: tone }]}>{debt.direction === "they_owe_me" ? t("Collect all") : t("Pay all")}</Text>
            </Pressable>
          ) : null}
        </View>
        <Pressable
          accessibilityLabel={expanded ? t("Hide payment history") : t("Show payment history")}
          hitSlop={8}
          style={styles.expandButton}
          onPress={(event) => {
            event.stopPropagation();
            onToggleHistory();
          }}
        >
          <Icon name={expanded ? "chevron-up" : "chevron-down"} size={17} color={theme.colors.subtle} />
        </Pressable>
      </Pressable>
      {expanded ? <DebtPaymentHistoryList payments={payments} debt={debt} onOpenPaymentEdit={onOpenPaymentEdit} /> : null}
    </View>
  );
}

const CounterpartyDebtGroupRow = memo(function CounterpartyDebtGroupRow({
  group,
  last,
  selectedDebtSet,
  selectionMode,
  expanded,
  expandedDebtIds,
  paymentsByDebtId,
  onToggleGroup,
  onSelectGroup,
  onDebtPress,
  onDebtLongPress,
  onToggleDebtHistory,
  onOpenPaymentEdit,
  onQuickSettle,
  onAddDebtForPerson,
  person,
  onOpenPerson,
  onRemindPerson,
  payCodes,
  onPayAccount,
  displayName,
  remindable,
  allOpenDebts
}: {
  person?: Counterparty;
  /** The person's name as listed ("Minh · …286" for same-name people). */
  displayName: string;
  /** canRemind over ALL the person's debts (the group may be filtered). */
  remindable: boolean;
  /** Every open debt of the person, for settle-all (the group may be filtered). */
  allOpenDebts: DebtSummary[];
  onOpenPerson: (counterpartyId: number) => void;
  onRemindPerson: (counterpartyId: number) => void;
  /** Their payment codes, when I owe them. */
  payCodes?: PaymentQrCode[];
  onPayAccount: (codes: PaymentQrCode[], personName: string, counterpartyId: number) => void;
  group: DebtCounterpartyGroup;
  last: boolean;
  selectedDebtSet: Set<number>;
  selectionMode: boolean;
  expanded: boolean;
  expandedDebtIds: number[];
  paymentsByDebtId: Map<number, DebtPaymentHistory[]>;
  onToggleGroup: (key: string) => void;
  onSelectGroup: (group: DebtCounterpartyGroup) => void;
  onDebtPress: (debt: DebtSummary) => void;
  onDebtLongPress: (debtId: number) => void;
  onToggleDebtHistory: (debtId: number) => void;
  onOpenPaymentEdit: (payment: DebtPaymentHistory) => void;
  onQuickSettle: (debts: DebtSummary[], personName: string) => void;
  onAddDebtForPerson: (counterpartyId: number) => void;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const openDebts = allOpenDebts;
  const onPress = () => onToggleGroup(group.key);
  const onLongPress = () => onSelectGroup(group);
  const allSelected = group.debts.every((debt) => selectedDebtSet.has(debt.id));
  const someSelected = group.debts.some((debt) => selectedDebtSet.has(debt.id));
  const netTone = group.net >= 0 ? colors.debtReceivable : colors.debtPayable;
  const hasBothDirections = group.receivable > 0 && group.payable > 0;
  const today = expanded ? pickerDateToCsvDate(new Date()) : "";
  const metaParts = hasBothDirections
    ? [t("They owe {{amount}}", { amount: compactVnd(group.receivable) }), t("I owe {{amount}}", { amount: compactVnd(group.payable) }), t("{{count}} active", { count: group.activeCount })]
    : [
        t("{{count}} debts", { count: group.debts.length }),
        t("{{count}} active", { count: group.activeCount }),
        group.completedCount > 0 ? t("{{count}} completed", { count: group.completedCount }) : null
      ].filter(Boolean);

  return (
    <View style={!last && styles.rowDivider}>
      <Pressable
        style={({ pressed }) => [styles.groupRow, someSelected && styles.selected, pressed && !someSelected && styles.pressed]}
        onPress={onPress}
        onLongPress={onLongPress}
      >
        <View style={styles.groupTop}>
          {selectionMode ? <SelectionMark selected={allSelected} /> : null}
          <Pressable
            accessibilityLabel={t("About {{name}}", { name: displayName })}
            onPress={(event) => {
              event.stopPropagation();
              onOpenPerson(group.debts[0].counterpartyId);
            }}
          >
            <CounterpartyIcon type={group.counterpartyType} color={netTone} size={42} photoUri={person?.avatarUri} name={group.counterpartyName} />
          </Pressable>
          <View style={styles.groupText}>
            <RowHeader name={displayName} amount={approx(formatVnd(group.net), group.debts.some((debt) => debt.amountUncertain && debt.status !== "settled"))} color={netTone} />
            <Text style={styles.rowMeta} numberOfLines={2}>
              {[...metaParts, remindedAgo(person?.lastRemindedAt)].filter(Boolean).join(" / ")}
            </Text>
          </View>
          <Pressable
            accessibilityLabel={expanded ? t("Hide debts") : t("Show debts")}
            hitSlop={10}
            style={styles.chevron}
            onPress={(event) => {
              event.stopPropagation();
              onPress();
            }}
          >
            <Icon name={expanded ? "chevron-up" : "chevron-down"} size={17} color={colors.subtle} />
          </Pressable>
        </View>
        {/* Actions get their own line under the text, so they never take width from the name. */}
        {!selectionMode ? (
          <View style={[styles.actionRow, styles.groupActions]}>
            {remindable ? (
              <ActionPill
                icon="bell"
                text={t("Remind")}
                color={colors.accent}
                accessibilityLabel={t("Remind {{name}}", { name: displayName })}
                onPress={() => onRemindPerson(group.debts[0].counterpartyId)}
              />
            ) : null}
            {openDebts.length > 0 ? (
              <ActionPill
                icon="check-done"
                text={settleAllLabel(openDebts)}
                color={netTone}
                accessibilityLabel={t("Settle with {{name}}", { name: displayName })}
                onPress={() => onQuickSettle(openDebts, displayName)}
              />
            ) : null}
            {payCodes ? (
              <ActionPill
                icon={payCodes.some((code) => code.accountNumber) ? "copy" : "grid"}
                text={payCodes.some((code) => code.accountNumber) ? t("Copy account") : t("Show QR")}
                color={colors.accent}
                accessibilityLabel={t("Account and QR of {{name}}", { name: displayName })}
                onPress={() => onPayAccount(payCodes, displayName, group.debts[0].counterpartyId)}
              />
            ) : null}
            <ActionPill
              icon="add"
              color={colors.accent}
              accessibilityLabel={t("New debt with {{name}}", { name: displayName })}
              onPress={() => onAddDebtForPerson(group.debts[0].counterpartyId)}
            />
          </View>
        ) : null}
      </Pressable>
      {expanded ? (
        <View style={styles.groupChildren}>
          {/* The line on the left runs down from the person's avatar: everything on it is theirs. */}
          <View style={styles.childList}>
            {group.debts.map((debt, index) => (
              <NestedDebtRow
                key={debt.id}
                debt={debt}
                last={index === group.debts.length - 1}
                today={today}
                selected={selectedDebtSet.has(debt.id)}
                selectionMode={selectionMode}
                payments={paymentsByDebtId.get(debt.id) ?? []}
                expanded={expandedDebtIds.includes(debt.id)}
                onToggleHistory={() => onToggleDebtHistory(debt.id)}
                onOpenPaymentEdit={onOpenPaymentEdit}
                onLongPress={() => onDebtLongPress(debt.id)}
                onPress={() => {
                  if (selectionMode) onDebtLongPress(debt.id);
                  else onDebtPress(debt);
                }}
                onQuickSettle={() => onQuickSettle([debt], displayName)}
              />
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
});

/**
 * One debt inside an opened person. The person is already named in the row above, so the
 * note leads, with the date, due date and any status other than open under it; the small
 * arrow in the debt's colour says which way it goes. "Collect all" / "Pay all" sits in the
 * opened debt beside its payments, so closed rows stay one short block each.
 */
function NestedDebtRow({
  debt,
  last,
  today,
  selected,
  selectionMode,
  expanded,
  payments,
  onPress,
  onLongPress,
  onToggleHistory,
  onOpenPaymentEdit,
  onQuickSettle
}: {
  debt: DebtSummary;
  last: boolean;
  /** dd/MM/yyyy, for short dates and "days overdue". */
  today: string;
  selected: boolean;
  selectionMode: boolean;
  expanded: boolean;
  payments: DebtPaymentHistory[];
  onPress: () => void;
  onLongPress: () => void;
  onToggleHistory: () => void;
  onOpenPaymentEdit: (payment: DebtPaymentHistory) => void;
  onQuickSettle: () => void;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const theme = useTheme();
  const { colors } = theme;
  const tone = debtTone(theme, debt);
  const owedToMe = debt.direction === "they_owe_me";
  const directionText = owedToMe ? t("Owes me") : t("I owe them");
  const title = debt.note.trim() || directionText;
  const late = debt.dueDate && debt.status !== "settled" ? daysBetweenCsvDates(debt.dueDate, today) : 0;
  const due = debt.dueDate ? (late > 0 ? t("{{count}} days overdue", { count: late }) : t("Due {{date}}", { date: shortCsvDate(debt.dueDate, today) })) : null;
  const meta = [debt.date ? shortCsvDate(debt.date, today) : null, due, debt.status !== "open" ? statusLabelFromDebt(debt.status) : null].filter(Boolean).join(" / ");
  const amount = formatVndMaybe(debt.remainingAmount, debt.amountUncertain);
  const settleText = owedToMe ? t("Collect all") : t("Pay all");
  return (
    <View style={!last && styles.childDivider}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[title, directionText, amount, meta].filter(Boolean).join(", ")}
        style={({ pressed }) => [styles.childRow, selected && styles.selected, pressed && !selected && styles.pressed]}
        onPress={onPress}
        onLongPress={onLongPress}
      >
        {selectionMode ? <SelectionMark selected={selected} /> : null}
        <View style={[styles.childMark, { backgroundColor: owedToMe ? colors.debtReceivableSoft : colors.debtPayableSoft }]}>
          <Icon name={debtArrowIcon(debt)} size={13} color={tone} />
        </View>
        <View style={common.flex}>
          <View style={styles.rowHeader}>
            <Text style={[styles.childTitle, styles.rowName]} numberOfLines={2}>
              {title}
            </Text>
            <Text style={[styles.childAmount, { color: tone }]} numberOfLines={1}>
              {amount}
            </Text>
          </View>
          {meta ? (
            <Text style={[styles.rowMeta, late > 0 && { color: colors.dangerText }]} numberOfLines={2}>
              {meta}
            </Text>
          ) : null}
          {debt.status === "partial" ? <ProgressBar ratio={debt.principal > 0 ? Math.min(1, debt.paidAmount / debt.principal) : 0} color={tone} style={styles.childProgress} /> : null}
        </View>
        <Pressable
          accessibilityLabel={expanded ? t("Hide payment history") : t("Show payment history")}
          hitSlop={12}
          style={styles.chevron}
          onPress={(event) => {
            event.stopPropagation();
            onToggleHistory();
          }}
        >
          <Icon name={expanded ? "chevron-up" : "chevron-down"} size={16} color={colors.subtle} />
        </Pressable>
      </Pressable>
      {expanded ? (
        <View style={styles.childOpen}>
          {!selectionMode && debt.remainingAmount > 0 ? (
            <View style={styles.childActions}>
              <ActionPill icon="check" text={settleText} color={tone} accessibilityLabel={`${settleText}: ${title}`} onPress={onQuickSettle} />
            </View>
          ) : null}
          <DebtPaymentHistoryList payments={payments} debt={debt} nested onOpenPaymentEdit={onOpenPaymentEdit} />
        </View>
      ) : null}
    </View>
  );
}

/**
 * Name and amount of a debt row. The amount keeps its own column on the first line;
 * a long name wraps to a second line beside it, then ends with an ellipsis.
 */
function RowHeader({ name, amount, color }: { name: string; amount: string; color: string }) {
  const styles = useStyles();
  const common = useCommonStyles();
  return (
    <View style={styles.rowHeader}>
      <Text style={[styles.rowTitle, styles.rowName]} numberOfLines={2}>
        {name}
      </Text>
      <Text style={[common.amountNeutral, styles.rowAmount, { color }]} numberOfLines={1}>
        {amount}
      </Text>
    </View>
  );
}

/** Small outlined action under a person row; icon only when there is no text. */
function ActionPill({
  icon,
  text,
  color,
  accessibilityLabel,
  onPress
}: {
  icon: IconName;
  text?: string;
  color: string;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={4}
      style={({ pressed }) => [styles.actionPill, !text && styles.actionPillIcon, { borderColor: color }, pressed && styles.pressed]}
      onPress={(event) => {
        event.stopPropagation();
        onPress();
      }}
    >
      <Icon name={icon} size={14} color={color} />
      {text ? (
        <Text style={[styles.settlePillText, { color }]} numberOfLines={1}>
          {text}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** "Collect all" when every open debt is owed to me, "Pay all" when I owe all of them, otherwise "Settle all". */
function settleAllLabel(openDebts: DebtSummary[]) {
  if (openDebts.every((debt) => debt.direction === "they_owe_me")) return t("Collect all");
  if (openDebts.every((debt) => debt.direction === "i_owe_them")) return t("Pay all");
  return t("Settle all");
}

/** Handed down to every payment list without threading it through each row. */
const LegacyPaymentAction = createContext<(payment: DebtPaymentHistory) => void>(() => undefined);

function DebtPaymentHistoryList({
  payments,
  debt,
  nested,
  onOpenPaymentEdit
}: {
  payments: DebtPaymentHistory[];
  debt: DebtSummary;
  nested?: boolean;
  onOpenPaymentEdit: (payment: DebtPaymentHistory) => void;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const addToLedger = useContext(LegacyPaymentAction);
  if (payments.length === 0) {
    return <Text style={[styles.historyEmpty, nested && styles.historyNested]}>{t("No payment history.")}</Text>;
  }
  const color = colors.debtReceivable;
  return (
    <View style={[styles.historyPanel, nested && styles.historyNested]}>
      {payments.map((payment) => (
        <Pressable key={payment.id} style={styles.historyRow} onPress={() => onOpenPaymentEdit(payment)}>
          <View style={[styles.historyIcon, { backgroundColor: colors.debtReceivableSoft }]}>
            <Icon name={debt.direction === "they_owe_me" ? "arrow-down" : "arrow-up"} size={14} color={color} />
          </View>
          <View style={common.flex}>
            <Text style={styles.rowTitle} numberOfLines={2}>
              {payment.note || t("Payment")}
            </Text>
            <Text style={styles.rowMeta} numberOfLines={1}>
              {payment.date} / {payment.account} / {payment.legacy ? t("Legacy, not in ledger") : t("In ledger")}
            </Text>
          </View>
          <View style={styles.historyEnd}>
            <Text style={[common.amountNeutral, { color }]}>{formatVnd(payment.amount)}</Text>
            {payment.legacy ? (
              <Pressable
                accessibilityLabel={t("Add this old payment to the ledger")}
                style={[styles.settlePill, { borderColor: colors.accent, marginTop: 4 }]}
                onPress={(event) => {
                  event.stopPropagation();
                  addToLedger(payment);
                }}
              >
                <Icon name="add" size={12} color={colors.accent} />
                <Text style={[styles.settlePillText, { color: colors.accent }]}>{t("Add to ledger")}</Text>
              </Pressable>
            ) : null}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

function DebtFilterSheet({
  visible,
  filters,
  onChange,
  onApply,
  onClose
}: {
  visible: boolean;
  filters: DebtFilters;
  onChange: (filters: DebtFilters) => void;
  onApply: () => void;
  onClose: () => void;
}) {
  return (
    <BottomSheetModal
      visible={visible}
      title={t("Debt filters")}
      onClose={onClose}
      footer={
        <>
          <SecondaryButton icon="filter-reset" text={t("Reset")} onPress={() => onChange(DEFAULT_DEBT_FILTERS)} />
          <PrimaryButton icon="check" text={t("Apply filters")} onPress={onApply} />
        </>
      }
    >
      <SegmentedControl
        title={t("View")}
        options={VIEW_MODE_OPTIONS}
        value={filters.viewMode}
        onChange={(viewMode) => onChange({ ...filters, viewMode })}
        label={viewModeLabel}
      />
      <SegmentedControl
        title={t("Status")}
        options={STATUS_OPTIONS}
        value={filters.status}
        onChange={(status) => onChange({ ...filters, status })}
        label={statusLabel}
      />
      <SegmentedControl
        title={t("Direction")}
        options={DIRECTION_OPTIONS}
        value={filters.direction}
        onChange={(direction) => onChange({ ...filters, direction })}
        label={directionLabel}
      />
      <SelectButton title={t("Sort by")} options={SORT_OPTIONS} value={filters.sort} onChange={(sort) => onChange({ ...filters, sort })} label={sortLabel} />
    </BottomSheetModal>
  );
}

function debtTone(theme: ThemeTokens, debt: DebtSummary) {
  return debt.direction === "they_owe_me" ? theme.colors.debtReceivable : theme.colors.debtPayable;
}

function debtArrowIcon(debt: Pick<DebtSummary, "direction">): "arrow-up" | "arrow-down" {
  return debt.direction === "they_owe_me" ? "arrow-up" : "arrow-down";
}

function debtPaymentArrowIcon(debt: Pick<DebtSummary, "direction">): "arrow-up" | "arrow-down" {
  return debt.direction === "they_owe_me" ? "arrow-down" : "arrow-up";
}

function statusLabel(status: DebtStatusFilter) {
  if (status === "active") return t("Active");
  if (status === "completed") return t("Completed");
  if (status === "uncertain") return t("Amount not sure");
  return t("All");
}

function statusLabelFromDebt(status: DebtStatus) {
  if (status === "settled") return t("Completed");
  if (status === "partial") return t("Partial");
  return t("Open");
}

function directionLabel(direction: DebtDirectionFilter) {
  if (direction === "they_owe_me") return t("People owe me");
  if (direction === "i_owe_them") return t("I owe them");
  return t("All directions");
}

function viewModeLabel(viewMode: DebtViewMode) {
  return viewMode === "person" ? t("By person") : t("By debt");
}

function sortLabel(sort: DebtSort) {
  if (sort === "createdDesc") return t("Created newest");
  if (sort === "principalDesc") return t("Principal high to low");
  if (sort === "remainingDesc") return t("Remaining high to low");
  if (sort === "dueAsc") return t("Due date nearest");
  return t("Updated newest");
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    toolbarButton: { backgroundColor: c.surface },
    rowDivider: { borderBottomWidth: 1, borderBottomColor: c.divider },
    // space.lg on all four sides, no minimum height: same as the Ledger rows (shared/ui/ledger.tsx txRow).
    debtRow: {
      padding: space.lg,
      flexDirection: "row",
      // Top-aligned: rows grow to two or three lines on narrow phones.
      alignItems: "flex-start",
      gap: space.md
    },
    // Person row: the top line holds avatar, text and chevron; the actions get a line of their own.
    groupRow: { padding: space.lg },
    groupTop: { flexDirection: "row", alignItems: "flex-start", gap: space.md },
    // Text shorter than the avatar (42) is centred on it; taller text starts at the avatar's top.
    groupText: { flex: 1, minHeight: 42, justifyContent: "center" },
    // Starts under the text (avatar 42 + gap) and runs to the right edge of the row.
    groupActions: { marginLeft: 42 + space.md },
    splitMark: { width: 42, height: 42, borderRadius: radius.round, alignItems: "center", justifyContent: "center" },
    splitFooter: { flexDirection: "row", justifyContent: "flex-end", paddingHorizontal: space.lg, paddingVertical: space.md, borderTopWidth: 1, borderTopColor: c.divider },
    selected: { backgroundColor: c.selection },
    pressed: { backgroundColor: c.surfaceSoft },
    // The name takes what the amount leaves and wraps; the amount never shrinks or moves down.
    rowHeader: { flexDirection: "row", alignItems: "flex-start", gap: space.sm },
    rowName: { flex: 1, minWidth: 0 },
    // Same text boxes as the Ledger rows (shared/ui/ledger.tsx txTitle / txMetaText).
    rowTitle: { color: c.text, fontSize: type.size.body, lineHeight: Math.round(type.size.body * 1.35), includeFontPadding: false, fontFamily: f.bold },
    rowMeta: {
      marginTop: 3,
      color: c.muted,
      fontSize: type.size.label,
      lineHeight: Math.round(type.size.label * 1.35),
      includeFontPadding: false,
      fontFamily: f.medium
    },
    rowAmount: { marginLeft: "auto", lineHeight: Math.round(type.size.body * 1.35), includeFontPadding: false },
    progress: { marginTop: space.sm, height: 6 },
    settlePill: {
      alignSelf: "flex-start",
      maxWidth: "100%",
      marginTop: space.sm,
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: space.sm + 2,
      paddingVertical: 4,
      borderRadius: radius.round,
      borderWidth: 1,
      backgroundColor: c.surface
    },
    historyEnd: { alignItems: "flex-end", flexShrink: 0 },
    settlePillText: { flexShrink: 1, fontSize: type.size.label, fontFamily: type.fontFamily.bold },
    actionRow: { flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginTop: space.sm },
    actionPill: {
      maxWidth: "100%",
      height: 30,
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: space.sm + 2,
      borderRadius: radius.round,
      borderWidth: 1,
      backgroundColor: c.surface
    },
    actionPillIcon: { width: 30, paddingHorizontal: 0, justifyContent: "center" },
    chevron: { width: 24, height: 24, alignItems: "center", justifyContent: "center" },
    expandButton: { width: 32, height: 32, borderRadius: radius.round, backgroundColor: c.surfaceSoft, alignItems: "center", justifyContent: "center" },
    groupChildren: { backgroundColor: c.surfaceSunken, borderTopWidth: 1, borderTopColor: c.divider },
    // Starts under the centre of the person's avatar (row padding + half of 42).
    childList: { marginLeft: space.lg + 20, borderLeftWidth: 2, borderLeftColor: c.border },
    childDivider: { borderBottomWidth: 1, borderBottomColor: c.divider },
    childRow: { minHeight: 56, paddingVertical: space.md, paddingLeft: space.md, paddingRight: space.lg, flexDirection: "row", alignItems: "flex-start", gap: space.md },
    childMark: { width: 26, height: 26, borderRadius: radius.round, alignItems: "center", justifyContent: "center" },
    // A step under the person row: one size down, semi-bold, so the person's name and total lead.
    childTitle: { color: c.text, fontSize: type.size.body - 1, lineHeight: 18, includeFontPadding: false, fontFamily: f.semiBold },
    childAmount: { marginLeft: "auto", fontSize: type.size.body - 1, lineHeight: 18, includeFontPadding: false, fontFamily: f.bold },
    childProgress: { marginTop: space.sm, height: 4 },
    // The opened debt: its payments take the row's full width from the mark on; the button lines up with the text.
    childOpen: { paddingLeft: space.md, paddingRight: space.lg, paddingBottom: space.md, gap: space.sm },
    childActions: { marginLeft: 26 + space.md, flexDirection: "row", flexWrap: "wrap", gap: space.sm },
    historyPanel: { marginHorizontal: space.lg, marginBottom: space.md, borderRadius: radius.lg, backgroundColor: c.surfaceSoft, overflow: "hidden" },
    historyNested: { marginHorizontal: 0, marginBottom: 0, backgroundColor: c.surface },
    historyEmpty: {
      marginHorizontal: space.lg,
      marginBottom: space.md,
      padding: space.md,
      borderRadius: radius.lg,
      backgroundColor: c.surfaceSoft,
      color: c.muted,
      fontSize: type.size.label + 1,
      fontFamily: f.medium
    },
    historyRow: { minHeight: 56, paddingHorizontal: space.md, flexDirection: "row", alignItems: "center", gap: space.md },
    historyIcon: { width: 30, height: 30, borderRadius: radius.round, alignItems: "center", justifyContent: "center" },
    detailHero: { flexDirection: "row", alignItems: "center", gap: space.md },
    detailTitle: { color: c.text, fontSize: type.size.heading, fontFamily: f.extraBold }
  };
});
