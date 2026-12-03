import { memo, startTransition, useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { categoryLabel, flowFilterTitle, flowLabel, sortCategoriesByLabel } from "../../../domain/category";
import { PeriodFilter, TransactionFilter } from "../../../domain/types";
import { AllCategoriesIcon, BottomSheetModal, CategoryIcon, Checkbox, CheckboxRow, DateField, PrimaryButton, SecondaryButton, SegmentedControl, SelectButton, useCommonStyles } from "../../../shared/components";
import { currentMonthRange } from "../../../shared/date";
import { monthLabel } from "../../../shared/format";
import { makeStyles } from "../../../theme";
import { i18n, t } from "../../../i18n";

const FLOW_OPTIONS: TransactionFilter["flow"][] = ["all", "expense", "income"];
const PERIOD_MODE_OPTIONS: PeriodFilter["mode"][] = ["month", "range"];
const SORT_OPTIONS: TransactionFilter["sort"][] = ["dateDesc", "createdDesc", "updatedDesc", "amountDesc", "amountAsc"];
/** The "All categories" row's key; not a category name anyone can type. */
const ALL = "\u0000all";

/** A category row's minimum height. */
const CATEGORY_ROW = 52;
/** At least this much of the sheet is above the category list (title, the other filters, the buttons). */
const ABOVE_CATEGORIES = 400;
/** The rows below the fold come after the sheet has slid in, this many per render. */
const MORE_CATEGORIES_AFTER_MS = 350;
const MORE_CATEGORIES = 12;

type TransactionFilterSheetProps = {
  visible: boolean;
  filter: TransactionFilter;
  monthOptions: string[];
  categoryOptions: string[];
  onApply: (filter: TransactionFilter) => void;
  onClose: () => void;
};

/** Memoized: pass stable handlers, so typing in the Ledger's search box does not redraw it. */
export const TransactionFilterSheet = memo(function TransactionFilterSheet({
  visible,
  filter,
  monthOptions,
  categoryOptions,
  onApply,
  onClose
}: TransactionFilterSheetProps) {
  const styles = useStyles();
  const common = useCommonStyles();
  const [draftFilter, setDraftFilter] = useState<TransactionFilter>(filter);
  const selectableCategories = useMemo(
    () => sortCategoriesByLabel(categoryOptions.filter((category) => category !== "all")),
    // The language too: the order follows the shown labels.
    [categoryOptions, i18n.language]
  );
  const draftRangePeriod = draftFilter.period.mode === "range" ? draftFilter.period : null;
  const setDraftPeriod = (period: PeriodFilter) => setDraftFilter({ ...draftFilter, period });
  const resetFilters = () =>
    setDraftFilter({
      ...draftFilter,
      flow: "all",
      period: { mode: "month", month: "all" },
      categories: [],
      sort: "dateDesc",
      uncertainOnly: false
    });
  // Stable, so the (memoized) category rows only re-render when their own tick changes.
  const toggleDraftCategory = useCallback(
    (category: string) =>
      setDraftFilter((draft) => ({
        ...draft,
        categories:
          category === ALL
            ? []
            : draft.categories.includes(category)
              ? draft.categories.filter((selected) => selected !== category)
              : [...draft.categories, category]
      })),
    []
  );

  useEffect(() => {
    if (visible) setDraftFilter(filter);
  }, [filter, visible]);

  return (
    <BottomSheetModal
      visible={visible}
      title={t("Transaction filters")}
      onClose={onClose}
      footer={
        <>
          <SecondaryButton icon="filter-reset" text={t("Reset")} onPress={resetFilters} />
          <PrimaryButton icon="check" text={t("Apply filters")} onPress={() => onApply(draftFilter)} />
        </>
      }
    >
      <SegmentedControl
        title={flowFilterTitle(draftFilter.scope)}
        options={FLOW_OPTIONS}
        value={draftFilter.flow}
        onChange={(flow) => setDraftFilter({ ...draftFilter, flow })}
        label={(flow) => flowLabel(flow, draftFilter.scope)}
      />
      <SegmentedControl
        title={t("Period type")}
        options={PERIOD_MODE_OPTIONS}
        value={draftFilter.period.mode}
        onChange={(mode) =>
          setDraftPeriod(
            mode === "month" ? { mode, month: "all" } : draftFilter.period.mode === "range" ? draftFilter.period : currentMonthRange()
          )
        }
        label={(mode) => (mode === "month" ? t("Month") : t("Date range"))}
      />
      {draftFilter.period.mode === "month" ? (
        <SelectButton
          title={t("Period")}
          options={monthOptions}
          value={draftFilter.period.month}
          onChange={(month) => setDraftPeriod({ mode: "month", month })}
          label={monthLabel}
        />
      ) : null}
      {draftRangePeriod ? (
        <View style={common.rangeGrid}>
          <DateField
            style={common.flex}
            label={t("From")}
            value={draftRangePeriod.startDate}
            onChange={(startDate) => setDraftPeriod({ mode: "range", startDate, endDate: draftRangePeriod.endDate })}
          />
          <DateField
            style={common.flex}
            label={t("To")}
            value={draftRangePeriod.endDate}
            onChange={(endDate) => setDraftPeriod({ mode: "range", startDate: draftRangePeriod.startDate, endDate })}
          />
        </View>
      ) : null}
      <SelectButton
        title={t("Sort by")}
        options={SORT_OPTIONS}
        value={draftFilter.sort}
        onChange={(sort) => setDraftFilter({ ...draftFilter, sort })}
        label={sortLabel}
      />
      <CheckboxRow
        checked={Boolean(draftFilter.uncertainOnly)}
        label={t("Only amounts not sure")}
        hint={t("Rows marked \"Not sure of the amount\", to fix them once you know.")}
        onPress={() => setDraftFilter({ ...draftFilter, uncertainOnly: !draftFilter.uncertainOnly })}
      />
      <View style={common.field}>
        <Text style={common.fieldLabel}>{t("Categories")}</Text>
        <CategoryChecklist categories={selectableCategories} selected={draftFilter.categories} onToggle={toggleDraftCategory} />
      </View>
    </BottomSheetModal>
  );
});

/**
 * Memoized, so the other filters do not redraw it. Only the rows that fit on screen are drawn with
 * the opening sheet; the rest follow in small steps once it has slid in.
 */
const CategoryChecklist = memo(function CategoryChecklist({
  categories,
  selected,
  onToggle
}: {
  categories: string[];
  selected: string[];
  onToggle: (category: string) => void;
}) {
  const styles = useStyles();
  const { height } = useWindowDimensions();
  const [drawn, setDrawn] = useState(() => Math.max(6, Math.ceil((height * 0.9 - ABOVE_CATEGORIES) / CATEGORY_ROW)));
  const [slidIn, setSlidIn] = useState(false);

  useEffect(() => {
    if (drawn >= categories.length) return;
    const timer = setTimeout(
      () =>
        startTransition(() => {
          setSlidIn(true);
          setDrawn((count) => count + MORE_CATEGORIES);
        }),
      slidIn ? 16 : MORE_CATEGORIES_AFTER_MS
    );
    return () => clearTimeout(timer);
  }, [categories.length, drawn, slidIn]);

  return (
    <View style={styles.panel}>
      <CategoryOption category={ALL} label={t("All categories")} active={selected.length === 0} onPress={onToggle} />
      {categories.slice(0, drawn).map((category) => (
        <CategoryOption key={category} category={category} label={categoryLabel(category)} active={selected.includes(category)} onPress={onToggle} />
      ))}
      {categories.length === 0 ? <Text style={styles.empty}>{t("No categories yet.")}</Text> : null}
    </View>
  );
});

export function sortLabel(sort: TransactionFilter["sort"]) {
  if (sort === "createdDesc") return t("Created newest");
  if (sort === "updatedDesc") return t("Updated newest");
  if (sort === "amountDesc") return t("Amount high to low");
  if (sort === "amountAsc") return t("Amount low to high");
  return t("Date newest");
}

const CategoryOption = memo(function CategoryOption({
  category,
  label,
  active,
  onPress
}: {
  category: string;
  label: string;
  active: boolean;
  onPress: (category: string) => void;
}) {
  const styles = useStyles();
  return (
    <Pressable style={[styles.option, active && styles.optionActive]} onPress={() => onPress(category)}>
      {category === ALL ? <AllCategoriesIcon size={32} /> : <CategoryIcon category={category} size={32} />}
      <Text style={[styles.optionText, active && styles.optionTextActive]} numberOfLines={1}>
        {label}
      </Text>
      <Checkbox checked={active} />
    </Pressable>
  );
});

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    panel: { borderRadius: radius.lg, backgroundColor: c.surfaceSoft, overflow: "hidden" },
    option: {
      minHeight: 52,
      paddingHorizontal: space.md + 2,
      paddingVertical: space.sm,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space.md,
      borderBottomWidth: 1,
      borderBottomColor: c.divider
    },
    optionActive: { backgroundColor: c.selection },
    optionText: { flex: 1, color: c.text, fontSize: type.size.body, fontFamily: f.medium },
    optionTextActive: { color: c.accent, fontFamily: f.bold },
    empty: { padding: space.md, color: c.muted, fontFamily: f.medium }
  };
});
