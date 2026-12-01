import { memo, useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { categoryLabel, flowFilterTitle, flowLabel, sortCategoriesByLabel } from "../../../domain/category";
import { PeriodFilter, TransactionFilter } from "../../../domain/types";
import { AllCategoriesIcon, BottomSheetModal, CategoryIcon, Checkbox, CheckboxRow, DateField, PrimaryButton, SecondaryButton, SegmentedControl, SelectButton, useCommonStyles } from "../../../shared/components";
import { currentMonthRange } from "../../../shared/date";
import { monthLabel } from "../../../shared/format";
import { makeStyles } from "../../../theme";
import { t } from "../../../i18n";

const FLOW_OPTIONS: TransactionFilter["flow"][] = ["all", "expense", "income"];
const PERIOD_MODE_OPTIONS: PeriodFilter["mode"][] = ["month", "range"];
const SORT_OPTIONS: TransactionFilter["sort"][] = ["dateDesc", "createdDesc", "updatedDesc", "amountDesc", "amountAsc"];
/** The "All categories" row's key; not a category name anyone can type. */
const ALL = "\u0000all";

type TransactionFilterSheetProps = {
  visible: boolean;
  filter: TransactionFilter;
  monthOptions: string[];
  categoryOptions: string[];
  onApply: (filter: TransactionFilter) => void;
  onClose: () => void;
};

export function TransactionFilterSheet({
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
  const selectableCategories = sortCategoriesByLabel(categoryOptions.filter((category) => category !== "all"));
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
        <View style={styles.panel}>
          <CategoryOption category={ALL} label={t("All categories")} active={draftFilter.categories.length === 0} onPress={toggleDraftCategory} />
          {selectableCategories.map((category) => (
            <CategoryOption
              key={category}
              category={category}
              label={categoryLabel(category)}
              active={draftFilter.categories.includes(category)}
              onPress={toggleDraftCategory}
            />
          ))}
          {selectableCategories.length === 0 ? <Text style={styles.empty}>{t("No categories yet.")}</Text> : null}
        </View>
      </View>
    </BottomSheetModal>
  );
}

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
