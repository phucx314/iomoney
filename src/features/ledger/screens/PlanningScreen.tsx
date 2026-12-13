import { ReactNode, useState } from "react";
import { Text, View } from "react-native";
import { AccountBalance, BudgetStatus, DebtReminder, RecurringRule, UpcomingRecurringRow } from "../../../domain/types";
import {
  BottomSheetModal,
  Card,
  CategoryIcon,
  categoryLeading,
  EmptyState,
  Field,
  Icon,
  IconButton,
  IconName,
  NavRow,
  PrimaryButton,
  ProgressBar,
  ScreenHeader,
  ScrollScreen,
  SectionHeader,
  SelectButton,
  useCommonStyles
} from "../../../shared/components";
import { compactVnd, formatSignedVnd, formatVnd, monthLabel } from "../../../shared/format";
import { formatMoneyInput, parseMoneyInput } from "../../../shared/moneyInput";
import { makeStyles, softTint, useTheme } from "../../../theme";
import { categoryLabel, sortCategoriesByLabel } from "../../../domain/category";
import { t } from "../../../i18n";

type PlanningScreenProps = {
  budgets: BudgetStatus[];
  accounts: AccountBalance[];
  recurringRules: RecurringRule[];
  /** Rows the rules will add later. Shown as planned; not saved and not in any balance. */
  upcomingRecurring: UpcomingRecurringRow[];
  reminders: DebtReminder[];
  monthOptions: string[];
  categoryOptions: string[];
  busy: boolean;
  onBack: () => void;
  onSaveBudget: (category: string, month: string, limitAmount: number) => void;
  onDeleteBudget: (budget: BudgetStatus) => void;
  onSaveAccount: (name: string, openingBalance: number) => void;
  onDeleteAccount: (account: AccountBalance) => void;
  onToggleRecurring: (rule: RecurringRule) => void;
  onDeleteRecurring: (rule: RecurringRule) => void;
  onGenerateDebtReminders: () => void;
  /** Subscriptions have a page of their own; this row leads there. */
  subscriptionsSummary: string;
  onOpenSubscriptions: () => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
};

const useStyles = makeStyles((t) => {
  const { space, radius } = t;
  return {
    // Leading icon at the top, level with the title (amount on the title line); action buttons stay centred.
    row: { flexDirection: "row", alignItems: "flex-start", gap: space.md },
    rowIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
    actions: { flexDirection: "row", gap: space.xs, alignSelf: "center" },
    smallButton: { width: 34, height: 34 },
    // Planned rows are not money yet: dimmed so they never read as real entries.
    plannedAmount: { opacity: 0.6 },
    emptyText: { paddingVertical: space.md }
  };
});

export function PlanningScreen({
  budgets,
  accounts,
  recurringRules,
  upcomingRecurring,
  reminders,
  monthOptions,
  categoryOptions,
  busy,
  onBack,
  onSaveBudget,
  onDeleteBudget,
  onSaveAccount,
  onDeleteAccount,
  onToggleRecurring,
  onDeleteRecurring,
  onGenerateDebtReminders,
  subscriptionsSummary,
  onOpenSubscriptions,
  scrollOffset,
  onScrollOffsetChange
}: PlanningScreenProps) {
  const common = useCommonStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [budgetCategory, setBudgetCategory] = useState(categoryOptions.find((item) => item !== "all") ?? "");
  const [budgetMonth, setBudgetMonth] = useState(monthOptions.find((item) => item !== "all") ?? "");
  const [budgetAmount, setBudgetAmount] = useState("");
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountName, setAccountName] = useState("");
  const [openingBalance, setOpeningBalance] = useState("");
  const selectableCategories = sortCategoriesByLabel(categoryOptions.filter((item) => item !== "all"));
  const selectableMonths = monthOptions.filter((item) => item !== "all");

  const saveBudget = () => {
    onSaveBudget(budgetCategory, budgetMonth, Math.abs(parseMoneyInput(budgetAmount)));
    setBudgetOpen(false);
    setBudgetAmount("");
  };
  const saveAccount = () => {
    onSaveAccount(accountName, parseMoneyInput(openingBalance));
    setAccountOpen(false);
    setAccountName("");
    setOpeningBalance("");
  };

  return (
    <View style={common.content}>
      <ScreenHeader title={t("Planning")} subtitle={t("Budgets, accounts and routines")} onBack={onBack} />
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange}>
        <SectionHeader title={t("Subscriptions")} first />
        <Card style={common.rowsCard}>
          <NavRow icon="repeat" title={t("All subscriptions")} subtitle={subscriptionsSummary} onPress={onOpenSubscriptions} last />
        </Card>
        <SectionHeader title={t("Budgets")} actionText={t("Add")} onAction={() => setBudgetOpen(true)} />
        <Card style={common.rowsCard}>
          {budgets.length === 0 ? <EmptyState variant="planning" size={96} title={t("No budget limits")} text={t("Set a monthly limit for a category to watch it grow.")} /> : null}
          {budgets.map((budget, index) => (
            <PlanningRow key={budget.id} last={index === budgets.length - 1}>
              <CategoryIcon category={budget.category} size={40} />
              <View style={common.flex}>
                <Text style={common.rowTitle} numberOfLines={2}>{categoryLabel(budget.category)}</Text>
                <Text style={common.rowMeta}>
                  {monthLabel(budget.month)} / {t("{{spent}} of {{limit}}", { spent: compactVnd(budget.spentAmount), limit: compactVnd(budget.limitAmount) })}
                </Text>
                <ProgressBar
                  ratio={budget.usageRatio}
                  color={budget.usageRatio >= 1 ? colors.expense : budget.usageRatio >= 0.8 ? colors.warning : colors.accent}
                />
              </View>
              <Text style={budget.remainingAmount >= 0 ? common.amountIncome : common.amountExpense}>{compactVnd(budget.remainingAmount)}</Text>
              <IconButton icon="trash" label={t("Delete budget")} color={colors.danger} size={17} style={styles.smallButton} onPress={() => onDeleteBudget(budget)} />
            </PlanningRow>
          ))}
        </Card>

        <SectionHeader title={t("Accounts")} actionText={t("Add")} onAction={() => setAccountOpen(true)} />
        <Card style={common.rowsCard}>
          {accounts.length === 0 ? <Text style={[common.muted, styles.emptyText]}>{t("No accounts yet.")}</Text> : null}
          {accounts.map((account, index) => (
            <PlanningRow key={account.id} last={index === accounts.length - 1}>
              <RowIcon icon="wallet" color={colors.accent} />
              <View style={common.flex}>
                <Text style={common.rowTitle} numberOfLines={2}>{account.name}</Text>
                <Text style={common.rowMeta}>
                  {t("Opening {{amount}} / {{count}} records", { amount: compactVnd(account.openingBalance), count: account.transactionCount })}
                </Text>
                {account.upcomingCount > 0 ? (
                  <Text style={common.rowMeta}>
                    {t("Upcoming {{amount}} in {{count}} dated rows (not in balance yet)", { amount: formatSignedVnd(account.upcomingAmount), count: account.upcomingCount })}
                  </Text>
                ) : null}
              </View>
              <Text style={account.currentBalance >= 0 ? common.amountIncome : common.amountExpense}>{formatSignedVnd(account.currentBalance)}</Text>
              <IconButton icon="trash" label={t("Delete account")} color={colors.danger} size={17} style={styles.smallButton} onPress={() => onDeleteAccount(account)} />
            </PlanningRow>
          ))}
        </Card>

        <SectionHeader title={t("Recurring rules")} />
        <Card style={common.rowsCard}>
          {recurringRules.length === 0 ? <Text style={[common.muted, styles.emptyText]}>{t("Create a repeated transaction to save a rule here.")}</Text> : null}
          {recurringRules.map((rule, index) => (
            <PlanningRow key={rule.id} last={index === recurringRules.length - 1}>
              <RowIcon icon="refresh" color={rule.active ? colors.sync : colors.muted} />
              <View style={common.flex}>
                <Text style={common.rowTitle} numberOfLines={2}>{rule.note}</Text>
                <Text style={common.rowMeta}>
                  {rule.frequency === "weekly" ? t("Weekly") : rule.frequency === "monthly" ? t("Monthly") : t("Yearly")} / {t("next {{date}}", { date: rule.nextDate })} / {rule.account}
                </Text>
              </View>
              <Text style={rule.amount >= 0 ? common.amountIncome : common.amountExpense}>{formatSignedVnd(rule.amount)}</Text>
              <View style={styles.actions}>
                <IconButton
                  icon={rule.active ? "pause" : "play"}
                  label={rule.active ? t("Pause rule") : t("Resume rule")}
                  color={colors.accent}
                  size={16}
                  style={styles.smallButton}
                  onPress={() => onToggleRecurring(rule)}
                />
                <IconButton icon="trash" label={t("Delete rule")} color={colors.danger} size={17} style={styles.smallButton} onPress={() => onDeleteRecurring(rule)} />
              </View>
            </PlanningRow>
          ))}
        </Card>

        <SectionHeader title={t("Planned")} subtitle={t("What your recurring rules will add. Each row is saved on its day.")} />
        <Card style={common.rowsCard}>
          {upcomingRecurring.length === 0 ? <Text style={[common.muted, styles.emptyText]}>{t("Nothing planned in the next 45 days.")}</Text> : null}
          {upcomingRecurring.map((row, index) => (
            <PlanningRow key={`${row.ruleId}-${row.date}`} last={index === upcomingRecurring.length - 1}>
              <RowIcon icon="calendar" color={colors.muted} />
              <View style={common.flex}>
                <Text style={common.rowTitle} numberOfLines={2}>{row.note}</Text>
                <Text style={common.rowMeta}>
                  {t("Planned {{date}}", { date: row.date })} / {categoryLabel(row.category)} / {row.account}
                </Text>
              </View>
              <Text style={[row.amount >= 0 ? common.amountIncome : common.amountExpense, styles.plannedAmount]}>{formatSignedVnd(row.amount)}</Text>
            </PlanningRow>
          ))}
        </Card>

        <SectionHeader title={t("Debt reminders")} actionText={t("Notify")} actionIcon="bell" onAction={onGenerateDebtReminders} />
        <Card style={common.rowsCard}>
          {reminders.length === 0 ? <Text style={[common.muted, styles.emptyText]}>{t("No overdue or upcoming debts in the next 7 days.")}</Text> : null}
          {reminders.map((reminder, index) => {
            const overdue = reminder.daysUntilDue < 0;
            return (
              <PlanningRow key={reminder.debtId} last={index === reminders.length - 1}>
                <RowIcon icon={overdue ? "alert" : "calendar"} color={overdue ? colors.danger : colors.warning} />
                <View style={common.flex}>
                  <Text style={common.rowTitle} numberOfLines={2}>{reminder.counterpartyName}</Text>
                  <Text style={common.rowMeta}>
                    {overdue ? t("{{count}} days overdue", { count: Math.abs(reminder.daysUntilDue) }) : t("Due in {{count}} days", { count: reminder.daysUntilDue })} / {reminder.dueDate}
                  </Text>
                </View>
                <Text style={reminder.direction === "they_owe_me" ? common.amountDebtReceivable : common.amountDebtPayable}>{formatVnd(reminder.remainingAmount)}</Text>
              </PlanningRow>
            );
          })}
        </Card>
      </ScrollScreen>

      <BottomSheetModal
        visible={budgetOpen}
        title={t("Budget limit")}
        onClose={() => setBudgetOpen(false)}
        footer={<PrimaryButton icon="save" text={t("Save budget")} onPress={saveBudget} disabled={busy || !budgetCategory || !budgetMonth} />}
      >
        <SelectButton title={t("Month")} options={selectableMonths} value={budgetMonth} onChange={setBudgetMonth} label={monthLabel} />
        <SelectButton title={t("Category")} options={selectableCategories} value={budgetCategory} onChange={setBudgetCategory} label={categoryLabel} leading={categoryLeading} />
        <Field
          label={t("Limit amount")}
          value={budgetAmount}
          onChangeText={setBudgetAmount}
          money
          onBlur={() => setBudgetAmount(formatMoneyInput(Math.abs(parseMoneyInput(budgetAmount))))}
          keyboardType="decimal-pad"
        />
      </BottomSheetModal>

      <BottomSheetModal
        visible={accountOpen}
        title={t("Account")}
        onClose={() => setAccountOpen(false)}
        footer={<PrimaryButton icon="save" text={t("Save account")} onPress={saveAccount} disabled={busy || !accountName.trim()} />}
      >
        <Field label={t("Name")} value={accountName} onChangeText={setAccountName} />
        <Field
          label={t("Opening balance")}
          value={openingBalance}
          onChangeText={setOpeningBalance}
          money
          onBlur={() => setOpeningBalance(formatMoneyInput(parseMoneyInput(openingBalance)))}
          keyboardType="decimal-pad"
        />
      </BottomSheetModal>
    </View>
  );
}

function PlanningRow({ children, last }: { children: ReactNode; last: boolean }) {
  const styles = useStyles();
  const common = useCommonStyles();
  return <View style={[common.rowsCardRow, styles.row, !last && common.rowDivider]}>{children}</View>;
}

function RowIcon({ icon, color }: { icon: IconName; color: string }) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <View style={[styles.rowIcon, { backgroundColor: softTint(theme, color) }]}>
      <Icon name={icon} size={19} color={color} />
    </View>
  );
}
