import { Text, View } from "react-native";
import { CategorySummary, PeriodFilter } from "../../../domain/types";
import { Card, CategoryIcon, EmptyState, ProgressBar, ScreenHeader, ScrollScreen, SectionHeader, useCategoryColor, useCommonStyles } from "../../../shared/components";
import { formatSignedVnd } from "../../../shared/format";
import { makeStyles } from "../../../theme";
import { categoryLabel } from "../../../domain/category";
import { t } from "../../../i18n";

type CategoriesScreenProps = {
  period: PeriodFilter;
  categories: CategorySummary[];
  onBack: () => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
};

const useStyles = makeStyles((t) => ({
  card: { paddingVertical: t.space.xs, gap: 0 },
  row: { flexDirection: "row", alignItems: "center", gap: t.space.md, paddingVertical: t.space.md },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: t.colors.divider },
  rowHeader: { flexDirection: "row", alignItems: "center", gap: t.space.sm }
}));

export function CategoriesScreen({ period, categories, onBack, scrollOffset, onScrollOffsetChange }: CategoriesScreenProps) {
  const common = useCommonStyles();
  const expenseCategories = categories.filter((item) => item.flow === "expense");
  const incomeCategories = categories.filter((item) => item.flow === "income");

  return (
    <View style={common.content}>
      <ScreenHeader title={t("Categories")} subtitle={categoryPeriodNote(period)} onBack={onBack} />
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange}>
        <CategorySection title={t("Outcome")} items={expenseCategories} flow="expense" first />
        <CategorySection title={t("Income")} items={incomeCategories} flow="income" />
      </ScrollScreen>
    </View>
  );
}

function categoryPeriodNote(period: PeriodFilter) {
  if (period.mode === "range") return t("{{from}} to {{to}}", { from: period.startDate, to: period.endDate });
  if (period.month === "all") return t("Across all transactions");
  const [year, month] = period.month.split("-");
  return t("Activity for {{month}}", { month: `${month}/${year}` });
}

function CategorySection({ title, items, flow, first }: { title: string; items: CategorySummary[]; flow: "income" | "expense"; first?: boolean }) {
  const styles = useStyles();
  const common = useCommonStyles();
  const categoryColor = useCategoryColor();
  const maxAmount = Math.max(...items.map((item) => item.amount), 0);
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  return (
    <>
      <SectionHeader title={title} subtitle={items.length > 0 ? `${t("{{count}} categories", { count: items.length })} / ${formatSignedVnd(flow === "income" ? total : -total)}` : undefined} first={first} />
      <Card style={styles.card}>
        {items.length === 0 ? (
          <EmptyState variant="generic" size={92} title={t("No category data")} text={t("Nothing recorded in this period.")} />
        ) : (
          items.map((item, index) => (
            <View key={`${flow}-${item.category}`} style={[styles.row, index < items.length - 1 && styles.rowDivider]}>
              <CategoryIcon category={item.category} flow={flow} size={38} />
              <View style={common.flex}>
                <View style={styles.rowHeader}>
                  <Text style={[common.rowTitle, common.flex]} numberOfLines={1}>
                    {categoryLabel(item.category)}
                  </Text>
                  <Text style={flow === "income" ? common.amountIncome : common.amountExpense}>{formatSignedVnd(flow === "income" ? item.amount : -item.amount)}</Text>
                </View>
                <ProgressBar ratio={maxAmount > 0 ? Math.max(0.04, item.amount / maxAmount) : 0} color={categoryColor(item.category)} />
              </View>
            </View>
          ))
        )}
      </Card>
    </>
  );
}
