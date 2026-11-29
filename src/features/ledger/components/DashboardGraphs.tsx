import { Pressable, Text, View } from "react-native";
import { CashflowTrendPoint, CategorySummary, DebtSummary, MonthlySummary } from "../../../domain/types";
import { Card, CategoryIcon, Icon, IconName, SectionHeader, SignalCard, useCategoryColor, useCommonStyles } from "../../../shared/components";
import { compactVnd } from "../../../shared/format";
import { makeStyles, ThemeTokens, useTheme } from "../../../theme";
import { CashflowBars, ChartLegend } from "./CashflowBars";

type DashboardGraphsProps = {
  trend: CashflowTrendPoint[];
  debts: DebtSummary[];
  categories: CategorySummary[];
  summary: MonthlySummary | null;
  onOpenCashflow: () => void;
  onOpenCategories: () => void;
};

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    cardHeader: { flexDirection: "row", alignItems: "center", gap: space.sm },
    cardTitle: { flex: 1, color: c.text, fontSize: type.size.bodyLarge, includeFontPadding: false, fontFamily: f.extraBold },
    cardAction: { flexDirection: "row", alignItems: "center", gap: 2 },
    cardActionText: { color: c.accent, fontSize: type.size.label + 1, fontFamily: f.bold },
    mixTrack: { height: 14, borderRadius: radius.round, overflow: "hidden", flexDirection: "row", gap: 3, backgroundColor: c.surfaceSoft },
    mixSegment: { height: "100%", borderRadius: radius.round },
    mixRow: { flexDirection: "row", alignItems: "center", gap: space.md },
    mixLabel: { flex: 1, color: c.text, fontSize: type.size.body, fontFamily: f.semiBold },
    mixValue: { color: c.text, fontSize: type.size.body, fontFamily: f.numeric, fontVariant: ["lining-nums" as const] },
    mixShare: { minWidth: 40, textAlign: "right", color: c.muted, fontSize: type.size.label, fontFamily: f.bold }
  };
});

export function DashboardGraphs({ trend, debts, categories, summary, onOpenCashflow, onOpenCategories }: DashboardGraphsProps) {
  const styles = useStyles();
  const common = useCommonStyles();
  const theme = useTheme();
  const { colors } = theme;
  const categoryColor = useCategoryColor();
  const debt = debtTotals(debts);
  const dashboardTrend = trend.slice(-6);
  const expenseCategories = categories.filter((item) => item.flow === "expense").slice(0, 4);
  const totalExpenseMix = expenseCategories.reduce((sum, item) => sum + item.amount, 0);
  const signal = buildSignal(theme, summary, debt, expenseCategories);

  return (
    <>
      <SectionHeader title="Insights" />
      <Pressable onPress={onOpenCashflow}>
        <Card>
          <CardHeader icon="analytics" color={colors.accent} title="Cashflow trend" action="Details" />
          {dashboardTrend.length === 0 ? (
            <Text style={common.muted}>No trend data yet.</Text>
          ) : (
            <CashflowBars points={dashboardTrend} showNet />
          )}
          <ChartLegend
            items={[
              { color: colors.income, label: "Cash in" },
              { color: colors.expense, label: "Cash out" }
            ]}
          />
        </Card>
      </Pressable>

      <Pressable onPress={onOpenCategories} style={common.spaced}>
        <Card>
          <CardHeader icon="chart-pie" color={colors.highlight} title="Spending mix" action="View all" />
          {expenseCategories.length === 0 ? (
            <Text style={common.muted}>No spending mix in this period.</Text>
          ) : (
            <>
              <View style={styles.mixTrack}>
                {expenseCategories.map((item) => (
                  <View key={item.category} style={[styles.mixSegment, { backgroundColor: categoryColor(item.category), flex: Math.max(1, item.amount) }]} />
                ))}
              </View>
              {expenseCategories.map((item) => (
                <View key={item.category} style={styles.mixRow}>
                  <CategoryIcon category={item.category} size={32} />
                  <Text style={styles.mixLabel} numberOfLines={1}>
                    {item.category}
                  </Text>
                  <Text style={styles.mixValue}>{compactVnd(item.amount)}</Text>
                  <Text style={styles.mixShare}>{Math.round((item.amount / Math.max(1, totalExpenseMix)) * 100)}%</Text>
                </View>
              ))}
            </>
          )}
        </Card>
      </Pressable>

      <SignalCard icon={signal.icon} color={signal.color} title={signal.title} text={signal.text} style={common.spaced} />
    </>
  );
}

function CardHeader({ icon, color, title, action }: { icon: IconName; color: string; title: string; action: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.cardHeader}>
      <Icon name={icon} size={18} color={color} />
      <Text style={styles.cardTitle}>{title}</Text>
      <View style={styles.cardAction}>
        <Text style={styles.cardActionText}>{action}</Text>
        <Icon name="chevron-right" size={15} color={colors.accent} />
      </View>
    </View>
  );
}

function debtTotals(debts: DebtSummary[]) {
  return debts.reduce(
    (acc, debt) => {
      if (debt.direction === "lent") acc.receivable += debt.remainingAmount;
      else acc.payable += debt.remainingAmount;
      return acc;
    },
    { receivable: 0, payable: 0 }
  );
}

function buildSignal(
  theme: ThemeTokens,
  summary: MonthlySummary | null,
  debt: { receivable: number; payable: number },
  categories: CategorySummary[]
): { icon: IconName; color: string; title: string; text: string } {
  const c = theme.colors;
  if (!summary || summary.count === 0) {
    return {
      icon: "sprout",
      color: c.accent,
      title: "Ready for data",
      text: "Import or add records to unlock spending signals and cashflow comparisons."
    };
  }
  const burnRate = summary.totalInflow > 0 ? summary.expense / summary.totalInflow : 0;
  if (summary.net < 0) {
    return {
      icon: "alert",
      color: c.expense,
      title: "Cash out is ahead",
      text: `This period is ${compactVnd(Math.abs(summary.net))} below break-even. Top pressure: ${categories[0]?.category ?? "spending"}.`
    };
  }
  if (burnRate > 0.75) {
    return {
      icon: "speedometer",
      color: c.warning,
      title: "Tight margin",
      text: `Cash out is about ${Math.round(burnRate * 100)}% of cash in. Keeping it under 70% gives more room.`
    };
  }
  if (debt.payable > debt.receivable && debt.payable > 0) {
    return {
      icon: "trending-down",
      color: c.debtPayable,
      title: "Debt pressure",
      text: `You owe ${compactVnd(debt.payable - debt.receivable)} more than people owe you.`
    };
  }
  return {
    icon: "leaf",
    color: c.income,
    title: "Positive position",
    text: `Net cashflow is ${compactVnd(summary.net)} for this period. Keep watching the spending mix.`
  };
}
