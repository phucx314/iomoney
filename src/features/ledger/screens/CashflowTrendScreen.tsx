import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { CashflowTrendPoint } from "../../../domain/types";
import {
  Card,
  EmptyState,
  Icon,
  Metric,
  MetricGrid,
  ScreenHeader,
  ScrollScreen,
  SectionHeader,
  SegmentedControl,
  SignalCard,
  useCommonStyles
} from "../../../shared/components";
import { compactVnd, formatSignedVnd } from "../../../shared/format";
import { makeStyles, useTheme } from "../../../theme";
import { t, useI18n } from "../../../i18n";

type CashflowRange = "6" | "12" | "all";

type CashflowTrendScreenProps = {
  trend: CashflowTrendPoint[];
  onBack: () => void;
  onOpenMonthCategories: (month: string) => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
};

const RANGE_OPTIONS: CashflowRange[] = ["6", "12", "all"];

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  return {
    card: { paddingVertical: space.xs, gap: 0 },
    row: { paddingVertical: space.md, gap: space.sm },
    rowDivider: { borderBottomWidth: 1, borderBottomColor: c.divider },
    rowHeader: { flexDirection: "row", alignItems: "center", gap: space.sm },
    rowNet: { flexDirection: "row", alignItems: "center", gap: space.xs },
    bars: { gap: 5 },
    track: { height: 9, borderRadius: radius.round, backgroundColor: c.surfaceSoft, overflow: "hidden" },
    bar: { height: "100%", borderRadius: radius.round },
    meta: { flexDirection: "row", justifyContent: "space-between" },
    metaText: { color: c.muted, fontSize: type.size.label, fontFamily: type.fontFamily.semiBold }
  };
});

export function CashflowTrendScreen({ trend, onBack, onOpenMonthCategories, scrollOffset, onScrollOffsetChange }: CashflowTrendScreenProps) {
  const common = useCommonStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  const [range, setRange] = useState<CashflowRange>("12");
  const visibleTrend = useMemo(() => {
    const rows = range === "all" ? trend : trend.slice(-Number(range));
    return [...rows].reverse();
  }, [range, trend]);
  // The summary holds translated text: rebuilt when the language changes.
  const { language } = useI18n();
  const totals = useMemo(() => summarizeTrend(visibleTrend), [visibleTrend, language]);
  const maxFlow = Math.max(1, ...visibleTrend.flatMap((point) => [point.cashIn, point.cashOut]));

  return (
    <View style={common.content}>
      <ScreenHeader title={t("Cashflow trend")} subtitle={t("Tap a month to see its categories")} onBack={onBack} />
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange}>
        <SegmentedControl options={RANGE_OPTIONS} value={range} onChange={setRange} label={rangeLabel} />
        <View style={common.spaced}>
          <MetricGrid>
            <Metric label={t("Cash in")} value={totals.cashIn} icon="arrow-down-circle" tone="income" />
            <Metric label={t("Cash out")} value={-totals.cashOut} icon="arrow-up-circle" tone="expense" />
            <Metric label={t("Net")} value={totals.net} icon="pulse" tone={totals.net >= 0 ? "income" : "expense"} />
            <Metric label={t("Avg. net")} value={Math.round(totals.averageNet)} icon="chart-bar" tone={totals.averageNet >= 0 ? "income" : "expense"} />
          </MetricGrid>
        </View>

        <SectionHeader title={t("Monthly comparison")} />
        <Card style={styles.card}>
          {visibleTrend.length === 0 ? (
            <EmptyState variant="planning" size={96} title={t("No cashflow data yet")} text={t("Add or import records to compare months.")} />
          ) : (
            visibleTrend.map((point, index) => (
              <Pressable
                key={point.month}
                style={({ pressed }) => [styles.row, index < visibleTrend.length - 1 && styles.rowDivider, pressed && { opacity: 0.7 }]}
                onPress={() => onOpenMonthCategories(point.month)}
              >
                <View style={styles.rowHeader}>
                  <Text style={[common.rowTitle, common.flex]}>{monthLabel(point.month)}</Text>
                  <View style={styles.rowNet}>
                    <Text style={point.net >= 0 ? common.amountIncome : common.amountExpense}>{formatSignedVnd(point.net)}</Text>
                    <Icon name="chevron-right" size={16} color={colors.muted} />
                  </View>
                </View>
                <View style={styles.bars}>
                  <View style={styles.track}>
                    <View style={[styles.bar, { backgroundColor: colors.income, width: `${percent(point.cashIn, maxFlow)}%` }]} />
                  </View>
                  <View style={styles.track}>
                    <View style={[styles.bar, { backgroundColor: colors.expense, width: `${percent(point.cashOut, maxFlow)}%` }]} />
                  </View>
                </View>
                <View style={styles.meta}>
                  <Text style={styles.metaText}>{t("In {{amount}}", { amount: compactVnd(point.cashIn) })}</Text>
                  <Text style={styles.metaText}>{t("Out {{amount}}", { amount: compactVnd(point.cashOut) })}</Text>
                  <Text style={styles.metaText}>{t("{{count}} records", { count: point.count })}</Text>
                </View>
              </Pressable>
            ))
          )}
        </Card>

        <SignalCard
          icon={totals.net >= 0 ? "leaf" : "alert"}
          color={totals.net >= 0 ? colors.income : colors.expense}
          title={totals.signalTitle}
          text={totals.signalText}
          style={common.spacedLarge}
        />
      </ScrollScreen>
    </View>
  );
}

function summarizeTrend(trend: CashflowTrendPoint[]) {
  const cashIn = trend.reduce((sum, point) => sum + point.cashIn, 0);
  const cashOut = trend.reduce((sum, point) => sum + point.cashOut, 0);
  const net = cashIn - cashOut;
  const averageNet = trend.length > 0 ? net / trend.length : 0;
  const best = [...trend].sort((a, b) => b.net - a.net)[0];
  const worst = [...trend].sort((a, b) => a.net - b.net)[0];

  if (!best || !worst) {
    return { cashIn, cashOut, net, averageNet, signalTitle: t("Waiting for data"), signalText: t("Add or import records to compare monthly cashflow.") };
  }

  return {
    cashIn,
    cashOut,
    net,
    averageNet,
    signalTitle: net >= 0 ? t("Cashflow is positive") : t("Cashflow is negative"),
    signalText: t("Best month: {{best}} ({{bestNet}}). Weakest month: {{worst}} ({{worstNet}}).", { best: monthLabel(best.month), bestNet: formatSignedVnd(best.net), worst: monthLabel(worst.month), worstNet: formatSignedVnd(worst.net) })
  };
}

function rangeLabel(range: CashflowRange) {
  if (range === "all") return t("All time");
  return t("{{count}} months", { count: Number(range) });
}

function monthLabel(month: string) {
  const [year, mm] = month.split("-");
  return `${Number(mm)}/${year}`;
}

function percent(value: number, max: number) {
  if (value <= 0) return 0;
  return Math.max(2, Math.round((value / max) * 100));
}
