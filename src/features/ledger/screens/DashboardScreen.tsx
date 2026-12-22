import { LinearGradient } from "expo-linear-gradient";
import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, FadeIn, useAnimatedStyle, ZoomIn, ZoomOut, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { csvDateToKey, monthKeyFromDate } from "../../../data/csv";
import { CashflowTrendPoint, CategorySummary, DebtSummary, MonthlySummary, PeriodFilter, Transaction } from "../../../domain/types";
import {
  BottomSheetModal,
  EmptyState,
  FitText,
  Icon,
  IconButton,
  ListCard,
  Metric,
  MetricGrid,
  PrimaryButton,
  ScrollScreen,
  SecondaryButton,
  SectionHeader,
  SignalCard,
  TransactionListItem,
  useCommonStyles
} from "../../../shared/components";
import { DIMMED_OPACITY, PRESSED_OPACITY, SELECTED_FILL, SWITCH_DURATION_MS } from "../../../shared/ui/common";
import { FrostedFill } from "../../../shared/ui/frosted";
import { HeroModeSwitch } from "../components/HeroModeSwitch";
import { useAfterFirstFrame } from "../../../shared/ui/deferred";
import { addDaysToCsvDate } from "../../../shared/date";
import { compactVnd, periodChipLabel, formatSignedNumber, formatSignedVnd, maskAmount, monthLabel } from "../../../shared/format";
import { makeStyles, mixColor, useTheme, withAlpha } from "../../../theme";
import { DashboardGraphs } from "../components/DashboardGraphs";
import { HeroCalendar, useMonthCalendar } from "../components/HeroCalendar";
import { PeriodFields } from "../components/PeriodFields";
import { CalendarFlow, calendarToday, DashboardHeroMode, shiftMonth } from "../../../domain/monthCalendar";
import { t } from "../../../i18n";

type DashboardScreenProps = {
  period: PeriodFilter;
  setPeriod: (period: PeriodFilter) => void;
  monthOptions: string[];
  summary: MonthlySummary | null;
  debts: DebtSummary[];
  fullCategorySummary: CategorySummary[];
  cashflowTrend: CashflowTrendPoint[];
  recent: Transaction[];
  onOpenTransaction: (tx: Transaction) => void;
  onOpenTransactions: () => void;
  onOpenIncome: () => void;
  onOpenExpense: () => void;
  onOpenNet: () => void;
  /** A day on the month calendar: the Ledger on that day (dd/MM/yyyy), showing the calendar's flow. */
  onOpenDay: (date: string, flow: CalendarFlow) => void;
  /** What the hero card shows: the period's totals, or a month as a calendar (remembered in Settings). */
  heroMode: DashboardHeroMode;
  onHeroModeChange: (mode: DashboardHeroMode) => void;
  /**
   * The calendar's month ("yyyy-mm"), its own: the period above is neither read nor changed by it
   * (and hidden, not reset, while the calendar shows).
   */
  calendarMonth: string;
  onCalendarMonthChange: (month: string) => void;
  /**
   * What the calendar shows (its Net / Income / Expense chips): its own filter, like its month; the
   * period and the Ledger's filter neither change it nor are changed by it.
   */
  calendarFlow: CalendarFlow;
  onCalendarFlowChange: (flow: CalendarFlow) => void;
  /** A calendar chip held down: the Ledger on that month and flow (its own filter, not the period). */
  onOpenMonth: (flow: CalendarFlow, month: string) => void;
  onOpenDebts: (direction?: "they_owe_me" | "i_owe_them") => void;
  onOpenCashflow: () => void;
  onOpenCategories: () => void;
  /** Items in old data waiting for the user's decision (Review old data). */
  reviewCount: number;
  onOpenReview: () => void;
  /**
   * The totals show as a mask (the header's eye button): the hero's net, income and expense (and
   * the calendar's month chips), the two debt totals and the period's debt cashflow. Single records, days, due-soon tiles,
   * charts and the breakdown sheets keep their amounts.
   */
  amountsHidden: boolean;
  /** Off: the "Debt cashflow in this period" block is hidden (Settings > Show debt cashflow). */
  showDebtCashflow: boolean;
  /** The daily backup keeps failing (or has not worked for a week). */
  backupUnhealthy: boolean;
  onOpenBackup: () => void;
  /** The subscriptions card (SubscriptionsCard), drawn above Debts. */
  subscriptionsCard?: ReactNode;
  /** The spending challenges card (ChallengesCard), drawn after the subscriptions. */
  challengesCard?: ReactNode;
  /** Where Home opens scrolled to, read when it is built (it keeps its own scroll after that). */
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
  /**
   * Today's date, from the app's last render. Home stays mounted while other tabs show; a new
   * day changes this, so Home draws "due soon" and "this month" again (it reads the date itself).
   */
  today: string;
};

const DEFAULT_DASHBOARD_PERIOD: PeriodFilter = { mode: "month", month: "all" };
const DUE_SOON_DAYS = 14;
/** Month arrows: 44dp wide in the 32dp pill, so these make a 48dp square (outward and up/down only: inward is the month). */
const PREV_SLOP = { top: 8, bottom: 8, left: 4 };
const NEXT_SLOP = { top: 8, bottom: 8, right: 4 };
/**
 * The 32dp "This month" button, 44dp to the touch: up/down and outward only (right). Its left edge
 * stays clear of the next-month arrow's slop, so a missed arrow tap does not jump.
 */
const TODAY_SLOP = { top: 6, bottom: 6, right: 12 };
/** Its pop in and out. */
const TODAY_POP_MS = 160;

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    hero: { borderRadius: radius.xl, overflow: "hidden", marginTop: space.xs, ...t.shadow.raised },
    heroGradient: { padding: space.xl, gap: space.md, minHeight: 210 },
    heroArt: { ...StyleSheet.absoluteFillObject },
    // Always one line: the view switch and the reset chip keep their size, the period chip gives way.
    heroTop: { flexDirection: "row", alignItems: "center", gap: space.xs + 2 },
    noShrink: { flexShrink: 0 },
    periodChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.xs,
      minHeight: 32,
      paddingHorizontal: space.sm,
      borderRadius: radius.round,
      overflow: "hidden",
      flexShrink: 1
    },
    periodText: { flexShrink: 1, color: c.onHero, fontSize: type.size.label + 1, fontFamily: f.bold },
    resetChip: { flexShrink: 0, width: 32, height: 32, borderRadius: radius.round, overflow: "hidden", alignItems: "center", justifyContent: "center" },
    heroLabel: { color: c.onHeroMuted, fontSize: type.size.label + 1, fontFamily: f.semiBold, marginTop: space.xs },
    heroValueRow: { flexDirection: "row", alignItems: "center", gap: space.sm, maxWidth: "84%" },
    heroValuePress: { flexShrink: 1 },
    heroValue: { flexShrink: 1, color: c.onHeroPositive, fontSize: type.size.hero, fontFamily: f.numeric, fontVariant: ["lining-nums" as const], letterSpacing: type.letterSpacing.tight },
    heroHelp: { width: 28, height: 28, borderRadius: radius.round, overflow: "hidden", alignItems: "center", justifyContent: "center" },
    heroFlows: { flexDirection: "row", gap: space.sm, marginTop: space.xs, maxWidth: "88%" },
    flowChip: { flex: 1, borderRadius: radius.lg, overflow: "hidden", padding: space.md, gap: 2 },
    flowChipHeader: { flexDirection: "row", alignItems: "center", gap: space.xs },
    flowLabel: { flex: 1, color: c.onHeroMuted, fontSize: type.size.caption, fontFamily: f.bold, textTransform: "uppercase", letterSpacing: type.letterSpacing.wide },
    flowValue: { color: c.onHeroPositive, fontSize: type.size.bodyLarge, fontFamily: f.numeric, fontVariant: ["lining-nums" as const] },
    // No overflow clip (FrostedFill rounds itself): the arrows' slop reaches past the pill's edge.
    monthChip: { flexDirection: "row", alignItems: "center", minHeight: 32, borderRadius: radius.round, flexShrink: 1 },
    monthArrow: { width: 44, height: 32, alignItems: "center", justifyContent: "center" },
    // Beside the month pill with a clear gap (the row's gap plus this), so it is not taken for the arrow.
    todayButton: { marginLeft: space.sm },
    monthText: { flexShrink: 1, color: c.onHero, fontSize: type.size.label + 1, fontFamily: f.bold, textAlign: "center", minWidth: 64 },
    /**
     * The calendar mode's chips and month, closer to the hero's edge than its top row (space.md
     * from it instead of space.xl) for wider days; their radius.md nests in the hero's radius.xl.
     */
    calendarBlock: { marginHorizontal: -(space.xl - space.md), gap: space.md },
    totalsBlock: { gap: space.md },
    miniFlows: { flexDirection: "row", gap: space.sm },
    miniChip: { flex: 1, borderRadius: radius.md, overflow: "hidden", paddingHorizontal: space.sm, paddingVertical: space.xs + 2, gap: 1 },
    miniLabel: { color: c.onHeroMuted, fontSize: type.size.micro, fontFamily: f.bold, textTransform: "uppercase", letterSpacing: type.letterSpacing.wide },
    miniValue: { color: c.onHeroPositive, fontSize: type.size.body, fontFamily: f.numeric, fontVariant: ["lining-nums" as const] },
    // The calendar's chosen chip (its flow): the hero's selected fill; the others dimmed.
    miniChipSelected: { ...StyleSheet.absoluteFillObject, borderRadius: radius.md, backgroundColor: withAlpha(c.onHero, SELECTED_FILL) },
    pressed: { opacity: PRESSED_OPACITY },
    records: { color: c.onHeroMuted, fontSize: type.size.label, fontFamily: f.medium },
    viewAll: {
      minHeight: 48,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: space.xs
    },
    viewAllText: { color: c.accent, fontSize: type.size.body, fontFamily: f.bold },
    formulaPanel: { borderRadius: radius.lg, backgroundColor: c.surfaceSoft, padding: space.md, gap: space.xs },
    formulaText: { color: c.subtle, fontSize: type.size.label + 1, fontFamily: f.medium, lineHeight: 18 },
    debtFlowTitle: { color: c.subtle, fontSize: type.size.label, fontFamily: f.bold, marginTop: space.md, marginBottom: space.xs },
    breakdownTotal: { borderBottomWidth: 0, marginTop: space.xs },
    breakdownTotalLabel: { color: c.text, fontSize: type.size.bodyLarge, fontFamily: f.extraBold },
    breakdownTotalValue: { fontSize: type.size.title }
  };
});

export function DashboardScreen({
  period,
  setPeriod,
  monthOptions,
  summary,
  debts,
  fullCategorySummary,
  cashflowTrend,
  recent,
  onOpenTransaction,
  onOpenTransactions,
  onOpenIncome,
  onOpenExpense,
  onOpenNet,
  onOpenDay,
  heroMode,
  onHeroModeChange,
  calendarMonth,
  onCalendarMonthChange,
  calendarFlow,
  onCalendarFlowChange,
  onOpenMonth,
  onOpenDebts,
  onOpenCashflow,
  onOpenCategories,
  reviewCount,
  onOpenReview,
  showDebtCashflow,
  backupUnhealthy,
  onOpenBackup,
  subscriptionsCard,
  challengesCard,
  scrollOffset,
  onScrollOffsetChange,
  amountsHidden
}: DashboardScreenProps) {
  const styles = useStyles();
  const common = useCommonStyles();
  const theme = useTheme();
  const { colors, artwork: art } = theme;
  const [heroSize, setHeroSize] = useState({ width: 0, height: 0 });
  // The saved offset is read once, when Home is built: it stays mounted between visits and keeps
  // its own scroll (the prop is left out of the memo's comparison in IOMoneyApp).
  const [restoredOffset] = useState(scrollOffset);
  // Opened near the top: the charts and Recent wait one frame. Scrolled down: all at once, so the saved offset lands.
  const belowFoldReady = useAfterFirstFrame(restoredOffset < 200);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [incomeBreakdownOpen, setIncomeBreakdownOpen] = useState(false);
  const [netBreakdownOpen, setNetBreakdownOpen] = useState(false);
  const [netFormulaOpen, setNetFormulaOpen] = useState(false);
  // The breakdown sheets show the amounts: hiding them closes a sheet that is open.
  useEffect(() => {
    if (!amountsHidden) return;
    setIncomeBreakdownOpen(false);
    setNetBreakdownOpen(false);
    setNetFormulaOpen(false);
  }, [amountsHidden]);
  const [draftPeriod, setDraftPeriod] = useState<PeriodFilter>(period);
  // Short in the chip (compactRangeLabel); the filter sheet and the Ledger keep the full dates.
  const periodSummary = periodChipLabel(period, true);
  const periodIsFiltered = period.mode !== "month" || period.month !== "all";
  const net = summary?.net ?? 0;
  const debtTotals = useMemo(() => {
    const filteredDebts = debts.filter((debt) => debtMatchesPeriod(debt, period));
    return filteredDebts.reduce(
      (acc, debt) => {
        if (debt.direction === "they_owe_me") acc.owedToMe += debt.remainingAmount;
        else acc.iOwe += debt.remainingAmount;
        return acc;
      },
      { owedToMe: 0, iOwe: 0 }
    );
  }, [debts, period]);
  // Read on each render; the `today` prop makes a new day re-render Home, which stays mounted.
  const today = calendarToday();
  // Due within two weeks, or already overdue: what the user has to pay / can ask for soon.
  const dueSoon = useMemo(() => {
    const limit = csvDateToKey(addDaysToCsvDate(today.date, DUE_SOON_DAYS));
    return debts.reduce(
      (acc, debt) => {
        if (debt.remainingAmount <= 0 || !debt.dueDate || csvDateToKey(debt.dueDate) > limit) return acc;
        if (debt.direction === "they_owe_me") {
          acc.collect += debt.remainingAmount;
          acc.collectCount += 1;
        } else {
          acc.pay += debt.remainingAmount;
          acc.payCount += 1;
        }
        return acc;
      },
      { pay: 0, payCount: 0, collect: 0, collectCount: 0 }
    );
  }, [debts, today.date]);
  const openFilters = () => {
    setDraftPeriod(period);
    setFiltersOpen(true);
  };
  const applyFilters = () => {
    setPeriod(draftPeriod);
    setFiltersOpen(false);
  };
  const heroSolid = mixColor(colors.heroStart, colors.heroEnd, 0.5);
  // Hidden amounts: no sign color either, only the hero's own text color.
  const signColor = (value: number) => (amountsHidden ? colors.onHero : value > 0 ? colors.onHeroPositive : value < 0 ? colors.onHeroNegative : colors.onHero);
  const shown = (text: string) => maskAmount(text, amountsHidden);
  const calendarMode = heroMode === "calendar";
  /**
   * Totals <-> Calendar: the card eases from its old height to the new one, and what sits under it
   * follows; the new content fades in inside it. How: the card's height is pinned at the old height
   * before the switch, the content (not limited by the card) reports its new height, and the pinned
   * height runs to it on the UI thread, then lets go (back to "as tall as the content"). Not played
   * when the phone asks to reduce motion, nor when the Dashboard first opens.
   */
  const reduceMotion = useReducedMotion();
  const switched = useRef(false);
  const contentHeight = useRef(0);
  const resizing = useRef(false);
  const releaseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** -1: as tall as the content. */
  const heroHeight = useSharedValue(-1);
  // Released with an explicit "auto": a key dropped from an animated style keeps its last value, which
  // pinned the card at the switch's height (a 6-week month got cut off).
  const heroHeightStyle = useAnimatedStyle(() => ({ height: heroHeight.value < 0 ? "auto" : heroHeight.value }));
  useEffect(() => () => {
    if (releaseTimer.current) clearTimeout(releaseTimer.current);
  }, []);
  const switchHeroMode = (mode: DashboardHeroMode) => {
    if (!reduceMotion && contentHeight.current > 0) {
      switched.current = true;
      resizing.current = true;
      heroHeight.value = contentHeight.current;
      // If the new content happens to be just as tall, no layout comes: let go anyway.
      if (releaseTimer.current) clearTimeout(releaseTimer.current);
      releaseTimer.current = setTimeout(() => {
        if (!resizing.current) return;
        resizing.current = false;
        heroHeight.value = -1;
      }, SWITCH_DURATION_MS * 2);
    }
    onHeroModeChange(mode);
  };
  const onHeroContentLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setHeroSize((current) => (current.width === width && current.height === height ? current : { width, height }));
    const from = contentHeight.current;
    contentHeight.current = height;
    if (!resizing.current) return;
    resizing.current = false;
    if (Math.abs(height - from) < 1) {
      heroHeight.value = -1;
      return;
    }
    heroHeight.value = withTiming(height, { duration: SWITCH_DURATION_MS, easing: Easing.out(Easing.cubic) }, (finished) => {
      if (finished) heroHeight.value = -1;
    });
  };
  // Only a new size or theme draws the art again (see the art's box below).
  const heroArt = useMemo(() => <art.HeroArt width={heroSize.width} height={heroSize.height} />, [art, heroSize]);
  const switchFade = switched.current && !reduceMotion ? FadeIn.duration(SWITCH_DURATION_MS).delay(SWITCH_DURATION_MS / 5) : undefined;
  // Read only in calendar mode; the period's summary is not used there.
  const calendar = useMonthCalendar(calendarMonth, calendarMode, summary, calendarFlow);
  const thisMonth = today.month;
  // Back to this month: beside the month pill, only when another month is shown.
  const showToday = calendarMode && calendarMonth !== thisMonth;
  /**
   * Calendar mode's small Net / Income / Expense chip, the calendar month's totals: a tap shows only
   * that flow on the calendar (again, or Net: both), held down it opens the Ledger on that month.
   */
  const miniFlow = (flow: CalendarFlow, label: string, value: number) => {
    const selected = calendarFlow === flow;
    return (
      <Pressable
        key={flow}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityHint={t("Long press to open this month in the Ledger")}
        // Pressed: dimmer than it was (a dimmed chip does not light up).
        style={({ pressed }) => [styles.miniChip, { opacity: (selected ? 1 : DIMMED_OPACITY) * (pressed ? PRESSED_OPACITY : 1) }]}
        onPress={() => onCalendarFlowChange(selected ? "all" : flow)}
        onLongPress={() => onOpenMonth(flow, calendarMonth)}
      >
        <FrostedFill tint={colors.heroFrosted} solidBase={heroSolid} radius={theme.radius.md} />
        {selected ? <View style={styles.miniChipSelected} pointerEvents="none" /> : null}
        <Text style={styles.miniLabel} numberOfLines={1}>
        {label}
      </Text>
        <FitText text={shown(formatSignedNumber(value))} fallback={amountsHidden ? undefined : compactVnd(value)} size={theme.typography.size.body} minSize={11} style={[styles.miniValue, { color: signColor(value) }]} />
      </Pressable>
    );
  };
  const resetPeriodNow = () => {
    setDraftPeriod(DEFAULT_DASHBOARD_PERIOD);
    setPeriod(DEFAULT_DASHBOARD_PERIOD);
  };

  return (
    <ScrollScreen scrollOffset={restoredOffset} onScrollOffsetChange={onScrollOffsetChange} pullToRefresh>
      {/* The card's height is animated on a view switch; the gradient and art fill it at any height. */}
      <Animated.View style={[styles.hero, { backgroundColor: heroSolid }, heroHeightStyle]}>
        <LinearGradient colors={[colors.heroStart, colors.heroEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        {heroSize.width > 0 ? (
          <View style={styles.heroArt} pointerEvents="none">
            {/* Memoized: any render of an Svg element makes Android's react-native-svg draw the
                whole art again in software, on the UI thread. */}
            {heroArt}
          </View>
        ) : null}
        <View style={styles.heroGradient} onLayout={onHeroContentLayout}>
          <View style={styles.heroTop}>
            {calendarMode ? (
              <View style={styles.monthChip}>
                <FrostedFill tint={colors.heroFrosted} solidBase={heroSolid} />
                {/* The arrows take the pill's ends and reach 48dp with their slop; the month between them does nothing, so a missed tap is harmless. */}
                <Pressable accessibilityRole="button" accessibilityLabel={t("Previous month")} hitSlop={PREV_SLOP} style={({ pressed }) => [styles.monthArrow, pressed && styles.pressed]} onPress={() => onCalendarMonthChange(shiftMonth(calendarMonth, -1))}>
                  <Icon name="chevron-left" size={16} color={colors.onHero} />
                </Pressable>
                <Text style={styles.monthText} numberOfLines={1}>
                  {monthLabel(calendarMonth)}
                </Text>
                <Pressable accessibilityRole="button" accessibilityLabel={t("Next month")} hitSlop={NEXT_SLOP} style={({ pressed }) => [styles.monthArrow, pressed && styles.pressed]} onPress={() => onCalendarMonthChange(shiftMonth(calendarMonth, 1))}>
                  <Icon name="chevron-right" size={16} color={colors.onHero} />
                </Pressable>
              </View>
            ) : (
              <>
            <Pressable accessibilityLabel={t("Change period")} style={styles.periodChip} onPress={openFilters}>
              <FrostedFill tint={colors.heroFrosted} solidBase={heroSolid} />
              <Icon name="calendar" size={15} color={colors.onHero} style={styles.noShrink} />
              <Text style={styles.periodText} numberOfLines={1}>
                {periodSummary}
              </Text>
              <Icon name="chevron-down" size={14} color={colors.onHero} style={styles.noShrink} />
            </Pressable>
            {periodIsFiltered ? (
              <Pressable accessibilityLabel={t("Reset period")} style={styles.resetChip} onPress={resetPeriodNow}>
                <FrostedFill tint={colors.heroFrosted} solidBase={heroSolid} />
                <Icon name="filter-reset" size={15} color={colors.onHero} />
              </Pressable>
            ) : null}
              </>
            )}
            {showToday ? (
              <Animated.View
                style={styles.todayButton}
                entering={reduceMotion ? undefined : ZoomIn.duration(TODAY_POP_MS)}
                exiting={reduceMotion ? undefined : ZoomOut.duration(TODAY_POP_MS)}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("This month")}
                  hitSlop={TODAY_SLOP}
                  style={({ pressed }) => [styles.resetChip, pressed && styles.pressed]}
                  onPress={() => onCalendarMonthChange(thisMonth)}
                >
                  <FrostedFill tint={colors.heroFrosted} solidBase={heroSolid} />
                  <Icon name="calendar-today" size={16} color={colors.onHero} />
                </Pressable>
              </Animated.View>
            ) : null}
            {/* Only what the hero shows: the period stays as it is (hidden, not reset, in calendar mode). */}
            {/* With the "This month" button out, the row has no room for the switch's words. */}
            <HeroModeSwitch mode={heroMode} onChange={switchHeroMode} solidBase={heroSolid} iconsOnly={showToday} />
          </View>
          {calendarMode ? (
            <Animated.View key="calendar" entering={switchFade} style={styles.calendarBlock}>
              <View style={styles.miniFlows}>
                {miniFlow("all", t("Net"), calendar.income - calendar.expense)}
                {miniFlow("income", t("Income"), calendar.income)}
                {miniFlow("expense", t("Expense"), -calendar.expense)}
              </View>
              <HeroCalendar month={calendarMonth} calendar={calendar} flow={calendarFlow} solidBase={heroSolid} onOpenDay={onOpenDay} />
            </Animated.View>
          ) : (
            <Animated.View key="totals" entering={switchFade} style={styles.totalsBlock}>
          <Text style={styles.heroLabel}>{t("Net cashflow / VND")}</Text>
          <View style={styles.heroValueRow}>
            <Pressable onPress={onOpenNet} style={styles.heroValuePress}>
              <Text
                style={[
                  styles.heroValue,
                  { fontSize: fitFontSize(shown(formatSignedNumber(net)), theme.typography.size.hero, 12), color: signColor(net) }
                ]}
                numberOfLines={1}
              >
                {shown(formatSignedNumber(net))}
              </Text>
            </Pressable>
            {/* Opens the amounts: not there while they are hidden. */}
            {amountsHidden ? null : (
              <Pressable accessibilityLabel={t("Show net breakdown")} style={styles.heroHelp} onPress={() => setNetBreakdownOpen(true)}>
                <FrostedFill tint={colors.heroFrosted} solidBase={heroSolid} />
                <Icon name="help" size={16} color={colors.onHero} />
              </Pressable>
            )}
          </View>
          <View style={styles.heroFlows}>
            <Pressable style={styles.flowChip} onPress={onOpenIncome} onLongPress={amountsHidden ? undefined : () => setIncomeBreakdownOpen(true)}>
              <FrostedFill tint={colors.heroFrosted} solidBase={heroSolid} radius={theme.radius.lg} />
              <View style={styles.flowChipHeader}>
                <Icon name="arrow-down-circle" size={15} color={colors.onHero} />
                <Text style={styles.flowLabel}>{t("Income")}</Text>
                {amountsHidden ? null : (
                  <Pressable accessibilityLabel={t("Show income breakdown")} hitSlop={8} onPress={() => setIncomeBreakdownOpen(true)}>
                    <Icon name="info" size={14} color={colors.onHeroMuted} />
                  </Pressable>
                )}
              </View>
              <FitText
                text={shown(formatSignedNumber(summary?.totalInflow ?? 0))}
                fallback={amountsHidden ? undefined : compactVnd(summary?.totalInflow ?? 0)}
                size={theme.typography.size.bodyLarge}
                minSize={12}
                style={[styles.flowValue, { color: signColor(summary?.totalInflow ?? 0) }]}
              />
            </Pressable>
            <Pressable style={styles.flowChip} onPress={onOpenExpense}>
              <FrostedFill tint={colors.heroFrosted} solidBase={heroSolid} radius={theme.radius.lg} />
              <View style={styles.flowChipHeader}>
                <Icon name="arrow-up-circle" size={15} color={colors.onHero} />
                <Text style={styles.flowLabel}>{t("Expense")}</Text>
              </View>
              <FitText
                text={shown(formatSignedNumber(summary ? -summary.expense : 0))}
                fallback={amountsHidden ? undefined : compactVnd(summary ? -summary.expense : 0)}
                size={theme.typography.size.bodyLarge}
                minSize={12}
                style={[styles.flowValue, { color: signColor(summary ? -summary.expense : 0) }]}
              />
            </Pressable>
          </View>
            </Animated.View>
          )}
          <Text style={styles.records}>
            {calendarMode
              ? t("{{count}} records in this month", { count: calendar.count })
              : t("{{count}} records in this period", { count: summary?.count ?? 0 })}
            {(calendarMode ? calendar.uncertain : summary?.uncertainCount)
              ? ` · ${t("≈ {{count}} amounts not sure", { count: calendarMode ? calendar.uncertain : summary?.uncertainCount ?? 0 })}`
              : ""}
          </Text>
        </View>
      </Animated.View>

      {backupUnhealthy ? (
        <Pressable onPress={onOpenBackup} accessibilityLabel={t("Open Backup")}>
          <SignalCard
            icon="warning"
            color={colors.expense}
            title={t("Backup is failing")}
            text={t("Your daily backup has not worked for a while. Tap to fix it.")}
            style={common.spacedLarge}
          />
        </Pressable>
      ) : null}

      {reviewCount > 0 ? (
        <Pressable onPress={onOpenReview} accessibilityLabel={t("Open Review old data")}>
          <SignalCard
            icon="warning"
            color={colors.warning}
            title={t("Review old data")}
            text={t("{{count}} items from older versions need your decision. Tap to review.", { count: reviewCount })}
            style={common.spacedLarge}
          />
        </Pressable>
      ) : null}

      {subscriptionsCard}
      {challengesCard}

      <SectionHeader title={t("Debts")} actionText={t("Open")} actionIcon="chevron-right" onAction={() => onOpenDebts()} />
      <MetricGrid>
        <Metric label={t("People owe me")} value={debtTotals.owedToMe} icon="owed-to-me" tone="debtReceivable" masked={amountsHidden} onPress={() => onOpenDebts("they_owe_me")} />
        <Metric label={t("I owe them")} value={-debtTotals.iOwe} icon="owed-by-me" tone="debtPayable" masked={amountsHidden} onPress={() => onOpenDebts("i_owe_them")} />
      </MetricGrid>
      {dueSoon.payCount + dueSoon.collectCount > 0 ? (
        <>
          <Text style={styles.debtFlowTitle}>{t("Due in the next {{count}} days or overdue", { count: DUE_SOON_DAYS })}</Text>
          <MetricGrid>
            <Metric label={t("To pay soon ({{count}})", { count: dueSoon.payCount })} value={-dueSoon.pay} icon="calendar" tone="debtPayable" masked={amountsHidden} onPress={() => onOpenDebts("i_owe_them")} />
            <Metric label={t("To collect soon ({{count}})", { count: dueSoon.collectCount })} value={dueSoon.collect} icon="calendar" tone="debtReceivable" masked={amountsHidden} onPress={() => onOpenDebts("they_owe_me")} />
          </MetricGrid>
        </>
      ) : null}
      {showDebtCashflow && ((summary?.debtCashIn ?? 0) > 0 || (summary?.debtCashOut ?? 0) > 0) ? (
        <>
          <Text style={styles.debtFlowTitle}>{t("Debt cashflow in this period (not in income / expense)")}</Text>
          <MetricGrid>
            <Metric label={t("Debt money in")} value={summary?.debtCashIn ?? 0} icon="arrow-down-circle" tone="debtReceivable" masked={amountsHidden} />
            <Metric label={t("Debt money out")} value={-(summary?.debtCashOut ?? 0)} icon="arrow-up-circle" tone="debtPayable" masked={amountsHidden} />
          </MetricGrid>
        </>
      ) : null}

      {/* Below the fold: drawn right after the tab's first frame (see useAfterFirstFrame). */}
      {belowFoldReady ? (
        <>
          <DashboardGraphs
            trend={cashflowTrend}
            debts={debts}
            categories={fullCategorySummary}
            summary={summary}
            onOpenCashflow={onOpenCashflow}
            onOpenCategories={onOpenCategories}
            masked={amountsHidden}
          />

          <SectionHeader title={t("Recent")} actionText={t("All")} actionIcon="list" onAction={onOpenTransactions} />
          <ListCard>
            {recent.map((tx) => (
              <TransactionListItem key={tx.id} tx={tx} onPress={() => onOpenTransaction(tx)} />
            ))}
            {recent.length === 0 ? (
              <EmptyState variant="ledger" title={t("Nothing growing yet")} text={t("Import a CSV or add your first transaction to plant the ledger.")} />
            ) : null}
            <Pressable style={styles.viewAll} onPress={onOpenTransactions}>
              <Text style={styles.viewAllText}>{t("View all transactions")}</Text>
              <Icon name="chevron-right" size={16} color={colors.accent} />
            </Pressable>
          </ListCard>
        </>
      ) : null}

      <BottomSheetModal
        visible={filtersOpen}
        title={t("Dashboard period")}
        onClose={() => setFiltersOpen(false)}
        footer={
          <>
            <SecondaryButton icon="filter-reset" text={t("Reset")} onPress={() => setDraftPeriod(DEFAULT_DASHBOARD_PERIOD)} />
            <PrimaryButton icon="check" text={t("Apply")} onPress={applyFilters} />
          </>
        }
      >
        <PeriodFields period={draftPeriod} onChange={setDraftPeriod} monthOptions={monthOptions} visible={filtersOpen} />
      </BottomSheetModal>

      <BottomSheetModal visible={incomeBreakdownOpen} title={t("Income breakdown")} onClose={() => setIncomeBreakdownOpen(false)}>
        <BreakdownRow label={t("Earned income")} value={summary?.income ?? 0} />
        <BreakdownRow label={t("Gifts/Support")} value={summary?.gift ?? 0} />
        <BreakdownRow label={t("Refund")} value={summary?.refund ?? 0} />
        {(summary?.transfer ?? 0) > 0 ? <BreakdownRow label={t("Unpaired transfers (review)")} value={summary?.transfer ?? 0} /> : null}
        <BreakdownRow label={t("Total income")} value={summary?.totalInflow ?? 0} strong />
        <Text style={styles.formulaText}>{t("Transfers between your accounts and debt money are not income.")}</Text>
      </BottomSheetModal>

      <BottomSheetModal
        visible={netBreakdownOpen}
        title={t("Net breakdown")}
        onClose={() => {
          setNetBreakdownOpen(false);
          setNetFormulaOpen(false);
        }}
        headerAction={<IconButton icon="help" onPress={() => setNetFormulaOpen((open) => !open)} label={t("Show net formula")} />}
      >
        <BreakdownRow label={t("Net")} value={net} tone={net >= 0 ? "income" : "expense"} strong />
        <BreakdownRow
          label={t("Net excl. Gifts/Support")}
          value={net - (summary?.gift ?? 0)}
          tone={net - (summary?.gift ?? 0) >= 0 ? "income" : "expense"}
          strong
        />
        {netFormulaOpen ? (
          <View style={styles.formulaPanel}>
            <Text style={styles.formulaText}>{t("Net = Total cash in - Cash out.")}</Text>
            <Text style={styles.formulaText}>{t("Net excl. Gifts/Support = Net - Gifts/Support.")}</Text>
            <Text style={styles.formulaText}>{t("Debt money, transfers between your accounts and rows excluded from reports are not counted.")}</Text>
          </View>
        ) : null}
      </BottomSheetModal>
    </ScrollScreen>
  );
}

/** Shrinks big numbers so they stay on one line (adjustsFontSizeToFit is native-only). */
function fitFontSize(text: string, base: number, comfortableLength: number) {
  if (text.length <= comfortableLength) return base;
  return Math.max(Math.round(base * 0.62), Math.round((base * comfortableLength) / text.length));
}


function debtMatchesPeriod(debt: DebtSummary, period: PeriodFilter) {
  if (period.mode === "month") {
    if (period.month === "all") return true;
    return monthKeyFromDate(debt.date) === period.month;
  }
  const debtDate = csvDateToKey(debt.date);
  const start = csvDateToKey(period.startDate);
  const end = csvDateToKey(period.endDate);
  return start <= end ? debtDate >= start && debtDate <= end : debtDate >= end && debtDate <= start;
}

function BreakdownRow({ label, value, tone = "income", strong }: { label: string; value: number; tone?: "income" | "expense"; strong?: boolean }) {
  const styles = useStyles();
  const common = useCommonStyles();
  const valueStyle = tone === "income" ? common.amountIncome : common.amountExpense;
  return (
    <View style={[common.detailRow, strong && styles.breakdownTotal]}>
      <Text style={strong ? styles.breakdownTotalLabel : common.detailLabel}>{label}</Text>
      <Text style={[valueStyle, strong && styles.breakdownTotalValue]}>{formatSignedVnd(value)}</Text>
    </View>
  );
}
