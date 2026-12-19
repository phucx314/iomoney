import { Pressable, Text, View } from "react-native";
import { CashflowTrendPoint, CategorySummary, ReportOverview } from "../../../domain/types";
import {
  Card,
  CategoryIcon,
  Icon,
  IconName,
  Metric,
  MetricGrid,
  ScreenHeader,
  ScrollScreen,
  SectionHeader,
  SignalCard,
  useCommonStyles
} from "../../../shared/components";
import { compactVnd, formatSignedVnd } from "../../../shared/format";
import { makeStyles, useTheme } from "../../../theme";
import { markRoom } from "../../../shared/markRoom";
import { CashflowBars, ChartLegend, shortMonthLabel } from "../components/CashflowBars";
import { categoryLabel } from "../../../domain/category";
import { t } from "../../../i18n";

type ReportsScreenProps = {
  overview: ReportOverview | null;
  trend: CashflowTrendPoint[];
  categories: CategorySummary[];
  onBack: () => void;
  onOpenCashflow: () => void;
  onOpenCategories: () => void;
  /** Off: the "Debt cashflow" section is hidden (Settings > Show debt cashflow). */
  showDebtCashflow: boolean;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
};

const useStyles = makeStyles((t) => {
  const { colors: c, space, typography: type } = t;
  const f = type.fontFamily;
  return {
    cardHeader: { flexDirection: "row", alignItems: "center", gap: space.sm },
    cardTitle: { flex: 1, color: c.text, fontSize: type.size.bodyLarge, includeFontPadding: false, ...markRoom(type.size.bodyLarge), fontFamily: f.extraBold },
    cardAction: { color: c.accent, fontSize: type.size.label + 1, fontFamily: f.bold },
    listTitle: { color: c.subtle, fontSize: type.size.label, fontFamily: f.bold, textTransform: "uppercase", letterSpacing: type.letterSpacing.wide, marginTop: space.xs },
    row: { flexDirection: "row", alignItems: "center", gap: space.md },
    rowLabel: { flex: 1, color: c.text, fontSize: type.size.body, fontFamily: f.semiBold }
  };
});

export function ReportsScreen({
  overview,
  trend,
  categories,
  onBack,
  onOpenCashflow,
  onOpenCategories,
  showDebtCashflow,
  scrollOffset,
  onScrollOffsetChange
}: ReportsScreenProps) {
  const common = useCommonStyles();
  const { colors } = useTheme();
  const expenseCategories = categories.filter((item) => item.flow === "expense").slice(0, 5);
  const incomeCategories = categories.filter((item) => item.flow === "income").slice(0, 5);
  const recentTrend = trend.slice(-6);
  const net = overview?.net ?? 0;
  const averageNet = overview?.averageMonthlyNet ?? 0;

  return (
    <View style={common.content}>
      <ScreenHeader title={t("Reports")} subtitle={t("All-time overview")} onBack={onBack} />
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange}>
        <MetricGrid>
          <Metric label={t("Cash in")} value={overview?.totalCashIn ?? 0} icon="arrow-down-circle" tone="income" />
          <Metric label={t("Cash out")} value={-(overview?.totalCashOut ?? 0)} icon="arrow-up-circle" tone="expense" />
          <Metric label={t("Net")} value={net} icon="pulse" tone={net >= 0 ? "income" : "expense"} />
          <Metric label={t("Avg. net / month")} value={Math.round(averageNet)} icon="chart-bar" tone={averageNet >= 0 ? "income" : "expense"} />
        </MetricGrid>

        {showDebtCashflow ? (
          <>
            <SectionHeader title={t("Debt cashflow")} subtitle={t("Lending, borrowing and repayments. Kept out of cash in and cash out.")} />
            <MetricGrid>
              <Metric label={t("Debt money in")} value={overview?.debtCashIn ?? 0} icon="arrow-down-circle" tone="debtReceivable" />
              <Metric label={t("Debt money out")} value={-(overview?.debtCashOut ?? 0)} icon="arrow-up-circle" tone="debtPayable" />
            </MetricGrid>
          </>
        ) : null}

        <SectionHeader title={t("Cashflow")} />
        <Pressable onPress={onOpenCashflow}>
          <Card>
            <CardHeader icon="analytics" color={colors.accent} title={t("Last 6 months")} />
            <CashflowBars points={recentTrend} />
            <ChartLegend
              items={[
                { color: colors.income, label: t("Cash in") },
                { color: colors.expense, label: t("Cash out") }
              ]}
            />
          </Card>
        </Pressable>

        <SectionHeader title={t("Categories")} />
        <Pressable onPress={onOpenCategories}>
          <Card>
            <CardHeader icon="chart-pie" color={colors.highlight} title={t("Top categories")} />
            <CategoryList title={t("Top spending")} items={expenseCategories} tone="expense" />
            <CategoryList title={t("Top income")} items={incomeCategories} tone="income" />
          </Card>
        </Pressable>

        <SignalCard
          icon="trophy"
          color={colors.warning}
          title={t("Best / weakest month")}
          text={t("Best {{best}}. Weakest {{worst}}.", {
            best: overview?.bestMonth ? `${shortMonthLabel(overview.bestMonth.month)} ${formatSignedVnd(overview.bestMonth.net)}` : "-",
            worst: overview?.weakestMonth ? `${shortMonthLabel(overview.weakestMonth.month)} ${formatSignedVnd(overview.weakestMonth.net)}` : "-"
          })}
          style={common.spacedLarge}
        />
      </ScrollScreen>
    </View>
  );
}

function CardHeader({ icon, color, title }: { icon: IconName; color: string; title: string }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={styles.cardHeader}>
      <Icon name={icon} size={18} color={color} />
      <Text style={styles.cardTitle}>{title}</Text>
      <Text style={styles.cardAction}>{t("Open")}</Text>
      <Icon name="chevron-right" size={15} color={colors.accent} />
    </View>
  );
}

function CategoryList({ title, items, tone }: { title: string; items: CategorySummary[]; tone: "income" | "expense" }) {
  const styles = useStyles();
  const common = useCommonStyles();
  return (
    <>
      <Text style={styles.listTitle}>{title}</Text>
      {items.length === 0 ? <Text style={common.muted}>{t("No data yet.")}</Text> : null}
      {items.map((item) => (
        <View key={`${tone}-${item.category}`} style={styles.row}>
          <CategoryIcon category={item.category} size={32} />
          <Text style={styles.rowLabel} numberOfLines={1}>
            {categoryLabel(item.category)}
          </Text>
          <Text style={tone === "income" ? common.amountIncome : common.amountExpense}>{compactVnd(item.amount)}</Text>
        </View>
      ))}
    </>
  );
}
