import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { calendarToday } from "../../../domain/monthCalendar";
import { clampMonths, MonthsRange, monthsFromPeriod, monthsRangePeriod, PeriodPickMode, periodPickMode, wholeMonthsOf } from "../../../domain/periodRange";
import { PeriodFilter } from "../../../domain/types";
import { t } from "../../../i18n";
import { DateField, SegmentedControl, SelectButton, useCommonStyles } from "../../../shared/components";
import { currentMonthRange } from "../../../shared/date";
import { monthLabel } from "../../../shared/format";

const PICK_MODES: PeriodPickMode[] = ["month", "months", "range"];

const pickModeLabel = (mode: PeriodPickMode) => (mode === "month" ? t("Month") : mode === "months" ? t("Month range") : t("Date range"));

/**
 * The period part of the Dashboard's and the Ledger's filter sheets: one month, from month to month,
 * or any dates. "Months" makes a plain date range (the 1st of From to the last day of To), so nothing
 * that reads a period needs to know about it; a range of whole months opens in it again.
 */
export function PeriodFields({
  period,
  onChange,
  monthOptions,
  visible
}: {
  period: PeriodFilter;
  onChange: (period: PeriodFilter) => void;
  /** "all" and the months with records (the month picker's list). */
  monthOptions: string[];
  /** The sheet is open: each time it opens, the picker follows the period it starts with. */
  visible: boolean;
}) {
  const common = useCommonStyles();
  const [picked, setPicked] = useState<PeriodPickMode>(() => periodPickMode(period));
  useEffect(() => {
    if (visible) setPicked(periodPickMode(period));
    // Only on opening: while open, the picked mode is the user's (a date range may be whole months).
  }, [visible]);
  // Reset (one month, all time) shows the month picker whatever was picked.
  const mode: PeriodPickMode = period.mode === "month" ? "month" : picked === "month" ? periodPickMode(period) : picked;
  const thisMonth = calendarToday().month;
  const months = mode === "months" ? wholeMonthsOf(period) ?? monthsFromPeriod(period, thisMonth) : null;
  // Months with records, this month, and the chosen ones; newest first.
  const monthChoices = useMemo(
    () => [...new Set([...monthOptions.filter((month) => month !== "all"), thisMonth, ...(months ? [months.from, months.to] : [])])].sort().reverse(),
    [monthOptions, thisMonth, months?.from, months?.to]
  );
  const pickMode = (next: PeriodPickMode) => {
    setPicked(next);
    if (next === "month") onChange({ mode: "month", month: "all" });
    else if (next === "months") {
      const range = monthsFromPeriod(period, thisMonth);
      onChange(monthsRangePeriod(range.from, range.to));
    } else onChange(period.mode === "range" ? period : currentMonthRange());
  };
  const setMonths = (range: MonthsRange, changed: keyof MonthsRange) => {
    const kept = clampMonths(range, changed);
    onChange(monthsRangePeriod(kept.from, kept.to));
  };

  return (
    <>
      <SegmentedControl title={t("Period type")} options={PICK_MODES} value={mode} onChange={pickMode} label={pickModeLabel} />
      {period.mode === "month" ? (
        <SelectButton title={t("Period")} options={monthOptions} value={period.month} onChange={(month) => onChange({ mode: "month", month })} label={monthLabel} />
      ) : null}
      {months ? (
        <View style={common.rangeGrid}>
          <View style={common.flex}>
            <SelectButton title={t("From month")} options={monthChoices} value={months.from} onChange={(from) => setMonths({ from, to: months.to }, "from")} label={monthLabel} />
          </View>
          <View style={common.flex}>
            <SelectButton title={t("To month")} options={monthChoices} value={months.to} onChange={(to) => setMonths({ from: months.from, to }, "to")} label={monthLabel} />
          </View>
        </View>
      ) : null}
      {period.mode === "range" && mode === "range" ? (
        <View style={common.rangeGrid}>
          <DateField style={common.flex} label={t("From")} value={period.startDate} onChange={(startDate) => onChange({ mode: "range", startDate, endDate: period.endDate })} />
          <DateField style={common.flex} label={t("To")} value={period.endDate} onChange={(endDate) => onChange({ mode: "range", startDate: period.startDate, endDate })} />
        </View>
      ) : null}
    </>
  );
}
