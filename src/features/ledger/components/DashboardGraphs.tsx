import { Pressable, Text, View } from "react-native";
import { CashflowTrendPoint, CategorySummary, DebtSummary, MonthlySummary } from "../../../domain/types";
import { Card, CategoryIcon, Icon, IconName, SectionHeader, SignalCard, useCategoryColor, useCommonStyles } from "../../../shared/components";
import { compactVnd, maskAmount } from "../../../shared/format";
import { makeStyles, ThemeTokens, useTheme } from "../../../theme";
import { markRoom } from "../../../shared/markRoom";
import { CashflowBars, ChartLegend } from "./CashflowBars";
import { categoryLabel } from "../../../domain/category";
import { t } from "../../../i18n";

type DashboardGraphsProps = {
  trend: CashflowTrendPoint[];
  debts: DebtSummary[];
  categories: CategorySummary[];
  summary: MonthlySummary | null;
  onOpenCashflow: () => void;
  onOpenCategories: () => void;
  /** Amounts hidden: every amount shows as the mask; the shares (bars, percents) stay. */
  masked: boolean;
};

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    cardHeader: { flexDirection: "row", alignItems: "center", gap: space.sm },
    cardTitle: { flex: 1, color: c.text, fontSize: type.size.bodyLarge, includeFontPadding: false, ...markRoom(type.size.bodyLarge), fontFamily: f.extraBold },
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

export function DashboardGraphs({ trend, debts, categories, summary, onOpenCashflow, onOpenCategories, masked }: DashboardGraphsProps) {
  const styles = useStyles();
  const common = useCommonStyles();
  const theme = useTheme();
  const { colors } = theme;
  const categoryColor = useCategoryColor();
  const debt = debtTotals(debts);
  const dashboardTrend = trend.slice(-6);
  const expenseCategories = categories.filter((item) => item.flow === "expense").slice(0, 4);
  const totalExpenseMix = expenseCategories.reduce((sum, item) => sum + item.amount, 0);
  const signal = buildSignal(theme, summary, debt, expenseCategories, (value) => maskAmount(compactVnd(value), masked));

  return (
    <>
      <SectionHeader title={t("Insights")} />
      <Pressable onPress={onOpenCashflow}>
        <Card>
          <CardHeader icon="analytics" color={colors.accent} title={t("Cashflow trend")} action={t("Details")} />
          {dashboardTrend.length === 0 ? (
            <Text style={common.muted}>{t("No trend data yet.")}</Text>
          ) : (
            <CashflowBars points={dashboardTrend} showNet masked={masked} />
          )}
          <ChartLegend
            items={[
              { color: colors.income, label: t("Cash in") },
              { color: colors.expense, label: t("Cash out") }
            ]}
          />
        </Card>
      </Pressable>

      <Pressable onPress={onOpenCategories} style={common.spaced}>
        <Card>
          <CardHeader icon="chart-pie" color={colors.highlight} title={t("Spending mix")} action={t("View all")} />
          {expenseCategories.length === 0 ? (
            <Text style={common.muted}>{t("No spending mix in this period.")}</Text>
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
                    {categoryLabel(item.category)}
                  </Text>
                  <Text style={[styles.mixValue, masked && { color: colors.muted }]}>{maskAmount(compactVnd(item.amount), masked)}</Text>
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
      if (debt.direction === "they_owe_me") acc.receivable += debt.remainingAmount;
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
  categories: CategorySummary[],
  /** Writes an amount into a sentence (the mask while amounts are hidden). */
  money: (value: number) => string
): { icon: IconName; color: string; title: string; text: string } {
  const c = theme.colors;
  if (!summary || summary.count === 0) {
    return {
      icon: "sprout",
      color: c.accent,
      title: t("Ready for data"),
      text: t("Import or add records to unlock spending signals and cashflow comparisons.")
    };
  }
  const burnRate = summary.totalInflow > 0 ? summary.expense / summary.totalInflow : 0;
  if (summary.net < 0) {
    return {
      icon: "alert",
      color: c.expense,
      title: t("Cash out is ahead"),
      text: t("This period is {{amount}} below break-even. Top pressure: {{category}}.", { amount: money(Math.abs(summary.net)), category: categories[0] ? categoryLabel(categories[0].category) : t("spending") })
    };
  }
  if (burnRate > 0.75) {
    return {
      icon: "speedometer",
      color: c.warning,
      title: t("Tight margin"),
      text: t("Cash out is about {{percent}}% of cash in. Keeping it under 70% gives more room.", { percent: Math.round(burnRate * 100) })
    };
  }
  if (debt.payable > debt.receivable && debt.payable > 0) {
    return {
      icon: "trending-down",
      color: c.debtPayable,
      title: t("Debt pressure"),
      text: t("You owe {{amount}} more than people owe you.", { amount: money(debt.payable - debt.receivable) })
    };
  }
  return {
    icon: "leaf",
    color: c.income,
    title: t("Positive position"),
    text: t("Net cashflow is {{amount}} for this period. Keep watching the spending mix.", { amount: money(summary.net) })
  };
}
