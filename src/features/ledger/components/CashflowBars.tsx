import { Text, View } from "react-native";
import { CashflowTrendPoint } from "../../../domain/types";
import { compactVnd, maskAmount } from "../../../shared/format";
import { useAmountsHidden } from "../../../shared/ui/amountMask";
import { makeStyles, useTheme } from "../../../theme";
import { t } from "../../../i18n";

const BAR_MAX_HEIGHT = 92;

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    chart: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: space.xs, paddingTop: space.xs },
    column: { flex: 1, alignItems: "center", gap: space.xs },
    bars: { height: BAR_MAX_HEIGHT, flexDirection: "row", alignItems: "flex-end", gap: 4 },
    track: { width: 11, height: BAR_MAX_HEIGHT, borderRadius: radius.round, backgroundColor: c.surfaceSoft, justifyContent: "flex-end", overflow: "hidden" },
    bar: { width: "100%", borderRadius: radius.round },
    income: { backgroundColor: c.income },
    expense: { backgroundColor: c.expense },
    month: { color: c.muted, fontSize: type.size.caption, fontFamily: f.bold },
    net: { fontSize: type.size.micro + 1, fontFamily: f.numeric, fontVariant: ["lining-nums" as const] },
    legend: { flexDirection: "row", gap: space.lg, marginTop: space.xs },
    legendItem: { flexDirection: "row", alignItems: "center", gap: space.xs + 2 },
    legendDot: { width: 9, height: 9, borderRadius: radius.round },
    legendText: { color: c.muted, fontSize: type.size.label, fontFamily: f.semiBold }
  };
});

export function CashflowBars({ points, showNet }: { points: CashflowTrendPoint[]; showNet?: boolean }) {
  const styles = useStyles();
  const maxFlow = Math.max(1, ...points.flatMap((point) => [point.cashIn, point.cashOut]));
  return (
    <View style={styles.chart}>
      {points.map((point) => (
        <View key={point.month} style={styles.column}>
          <View style={styles.bars}>
            <View style={styles.track}>
              <View style={[styles.bar, styles.income, { height: barHeight(point.cashIn, maxFlow) }]} />
            </View>
            <View style={styles.track}>
              <View style={[styles.bar, styles.expense, { height: barHeight(point.cashOut, maxFlow) }]} />
            </View>
          </View>
          <Text style={styles.month}>{shortMonthLabel(point.month)}</Text>
          {showNet ? <NetText value={point.net} /> : null}
        </View>
      ))}
    </View>
  );
}

function NetText({ value }: { value: number }) {
  const styles = useStyles();
  const { colors } = useTheme();
  // Hidden on the Dashboard: the line keeps its place (the card does not jump), without the amount or its color.
  const hidden = useAmountsHidden();
  return (
    <Text style={[styles.net, { color: hidden ? colors.muted : value >= 0 ? colors.income : colors.expense }]} numberOfLines={1}>
      {maskAmount(compactVnd(value), hidden)}
    </Text>
  );
}

export function ChartLegend({ items }: { items: { color: string; label: string }[] }) {
  const styles = useStyles();
  return (
    <View style={styles.legend}>
      {items.map((item) => (
        <View key={item.label} style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: item.color }]} />
          <Text style={styles.legendText}>{item.label}</Text>
        </View>
      ))}
    </View>
  );
}

function barHeight(value: number, max: number) {
  if (value <= 0) return 0;
  return Math.max(8, Math.round((value / max) * BAR_MAX_HEIGHT));
}

export function shortMonthLabel(month: string) {
  if (month === "all") return t("All");
  const [year, mm] = month.split("-");
  return `${Number(mm)}/${year.slice(2)}`;
}
