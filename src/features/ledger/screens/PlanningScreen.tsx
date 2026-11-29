import { ReactNode, useState } from "react";
import { Text, View } from "react-native";
import { AccountBalance, BackupSnapshot, BudgetStatus, DebtReminder, RecurringRule, UpcomingRecurringRow } from "../../../domain/types";
import {
  BottomSheetModal,
  Card,
  EmptyState,
  Field,
  Icon,
  IconButton,
  IconName,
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

type PlanningScreenProps = {
  budgets: BudgetStatus[];
  accounts: AccountBalance[];
  recurringRules: RecurringRule[];
  /** Rows the rules will add later. Shown as planned; not saved and not in any balance. */
  upcomingRecurring: UpcomingRecurringRow[];
  backups: BackupSnapshot[];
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
  onCreateBackup: () => void;
  onShareBackup: (backup: BackupSnapshot) => void;
  onDeleteBackup: (backup: BackupSnapshot) => void;
  onGenerateDebtReminders: () => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
};

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius } = t;
  return {
    card: { paddingVertical: space.xs, gap: 0 },
    row: { minHeight: t.sizing.row, flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md },
    rowDivider: { borderBottomWidth: 1, borderBottomColor: c.divider },
    rowIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
    actions: { flexDirection: "row", gap: space.xs },
    smallButton: { width: 34, height: 34 },
    // Planned rows are not money yet: dimmed so they never read as real entries.
    plannedAmount: { opacity: 0.6 },
    emptyText: { paddingVertical: space.lg }
  };
});

export function PlanningScreen({
  budgets,
  accounts,
  recurringRules,
  upcomingRecurring,
  backups,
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
  onCreateBackup,
  onShareBackup,
  onDeleteBackup,
  onGenerateDebtReminders,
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
  const selectableCategories = categoryOptions.filter((item) => item !== "all");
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
      <ScreenHeader title="Planning" subtitle="Budgets, accounts and routines" onBack={onBack} />
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange}>
        <SectionHeader title="Budgets" actionText="Add" onAction={() => setBudgetOpen(true)} first />
        <Card style={styles.card}>
          {budgets.length === 0 ? <EmptyState variant="planning" size={96} title="No budget limits" text="Set a monthly limit for a category to watch it grow." /> : null}
          {budgets.map((budget, index) => (
            <PlanningRow key={budget.id} last={index === budgets.length - 1}>
              <View style={common.flex}>
                <Text style={common.rowTitle}>{budget.category}</Text>
                <Text style={common.rowMeta}>
                  {monthLabel(budget.month)} / {compactVnd(budget.spentAmount)} of {compactVnd(budget.limitAmount)}
                </Text>
                <ProgressBar
                  ratio={budget.usageRatio}
                  color={budget.usageRatio >= 1 ? colors.expense : budget.usageRatio >= 0.8 ? colors.warning : colors.accent}
                />
              </View>
              <Text style={budget.remainingAmount >= 0 ? common.amountIncome : common.amountExpense}>{compactVnd(budget.remainingAmount)}</Text>
              <IconButton icon="trash" label="Delete budget" color={colors.danger} size={17} style={styles.smallButton} onPress={() => onDeleteBudget(budget)} />
            </PlanningRow>
          ))}
        </Card>

        <SectionHeader title="Accounts" actionText="Add" onAction={() => setAccountOpen(true)} />
        <Card style={styles.card}>
          {accounts.length === 0 ? <Text style={[common.muted, styles.emptyText]}>No accounts yet.</Text> : null}
          {accounts.map((account, index) => (
            <PlanningRow key={account.id} last={index === accounts.length - 1}>
              <RowIcon icon="wallet" color={colors.accent} />
              <View style={common.flex}>
                <Text style={common.rowTitle}>{account.name}</Text>
                <Text style={common.rowMeta}>
                  Opening {compactVnd(account.openingBalance)} / {account.transactionCount} records
                </Text>
                {account.upcomingCount > 0 ? (
                  <Text style={common.rowMeta}>
                    Upcoming {formatSignedVnd(account.upcomingAmount)} in {account.upcomingCount} dated row{account.upcomingCount === 1 ? "" : "s"} (not in balance yet)
                  </Text>
                ) : null}
              </View>
              <Text style={account.currentBalance >= 0 ? common.amountIncome : common.amountExpense}>{formatSignedVnd(account.currentBalance)}</Text>
              <IconButton icon="trash" label="Delete account" color={colors.danger} size={17} style={styles.smallButton} onPress={() => onDeleteAccount(account)} />
            </PlanningRow>
          ))}
        </Card>

        <SectionHeader title="Recurring rules" />
        <Card style={styles.card}>
          {recurringRules.length === 0 ? <Text style={[common.muted, styles.emptyText]}>Create a repeated transaction to save a rule here.</Text> : null}
          {recurringRules.map((rule, index) => (
            <PlanningRow key={rule.id} last={index === recurringRules.length - 1}>
              <RowIcon icon="refresh" color={rule.active ? colors.sync : colors.muted} />
              <View style={common.flex}>
                <Text style={common.rowTitle}>{rule.note}</Text>
                <Text style={common.rowMeta}>
                  {rule.frequency} / next {rule.nextDate} / {rule.account}
                </Text>
              </View>
              <Text style={rule.amount >= 0 ? common.amountIncome : common.amountExpense}>{formatSignedVnd(rule.amount)}</Text>
              <View style={styles.actions}>
                <IconButton
                  icon={rule.active ? "pause" : "play"}
                  label={rule.active ? "Pause rule" : "Resume rule"}
                  color={colors.accent}
                  size={16}
                  style={styles.smallButton}
                  onPress={() => onToggleRecurring(rule)}
                />
                <IconButton icon="trash" label="Delete rule" color={colors.danger} size={17} style={styles.smallButton} onPress={() => onDeleteRecurring(rule)} />
              </View>
            </PlanningRow>
          ))}
        </Card>

        <SectionHeader title="Planned" subtitle="What your recurring rules will add. Each row is saved on its day." />
        <Card style={styles.card}>
          {upcomingRecurring.length === 0 ? <Text style={[common.muted, styles.emptyText]}>Nothing planned in the next 45 days.</Text> : null}
          {upcomingRecurring.map((row, index) => (
            <PlanningRow key={`${row.ruleId}-${row.date}`} last={index === upcomingRecurring.length - 1}>
              <RowIcon icon="calendar" color={colors.muted} />
              <View style={common.flex}>
                <Text style={common.rowTitle}>{row.note}</Text>
                <Text style={common.rowMeta}>
                  Planned {row.date} / {row.category} / {row.account}
                </Text>
              </View>
              <Text style={[row.amount >= 0 ? common.amountIncome : common.amountExpense, styles.plannedAmount]}>{formatSignedVnd(row.amount)}</Text>
            </PlanningRow>
          ))}
        </Card>

        <SectionHeader title="Debt reminders" actionText="Notify" actionIcon="bell" onAction={onGenerateDebtReminders} />
        <Card style={styles.card}>
          {reminders.length === 0 ? <Text style={[common.muted, styles.emptyText]}>No overdue or upcoming debts in the next 7 days.</Text> : null}
          {reminders.map((reminder, index) => {
            const overdue = reminder.daysUntilDue < 0;
            return (
              <PlanningRow key={reminder.debtId} last={index === reminders.length - 1}>
                <RowIcon icon={overdue ? "alert" : "calendar"} color={overdue ? colors.danger : colors.warning} />
                <View style={common.flex}>
                  <Text style={common.rowTitle}>{reminder.counterpartyName}</Text>
                  <Text style={common.rowMeta}>
                    {overdue ? `${Math.abs(reminder.daysUntilDue)} days overdue` : `Due in ${reminder.daysUntilDue} days`} / {reminder.dueDate}
                  </Text>
                </View>
                <Text style={reminder.direction === "they_owe_me" ? common.amountDebtReceivable : common.amountDebtPayable}>{formatVnd(reminder.remainingAmount)}</Text>
              </PlanningRow>
            );
          })}
        </Card>

        <SectionHeader title="Backup snapshots" actionText="Backup now" actionIcon="save" onAction={onCreateBackup} />
        <Card style={styles.card}>
          {backups.length === 0 ? <Text style={[common.muted, styles.emptyText]}>No local snapshots yet.</Text> : null}
          {backups.map((backup, index) => (
            <PlanningRow key={backup.id} last={index === backups.length - 1}>
              <RowIcon icon="document" color={colors.subtle} />
              <View style={common.flex}>
                <Text style={common.rowTitle} numberOfLines={1}>
                  {backup.filename}
                </Text>
                <Text style={common.rowMeta}>
                  {backup.recordCount} records / {new Date(backup.createdAt).toLocaleString()}
                </Text>
              </View>
              <View style={styles.actions}>
                <IconButton icon="share" label="Share backup" color={colors.accent} size={16} style={styles.smallButton} onPress={() => onShareBackup(backup)} />
                <IconButton icon="trash" label="Delete backup" color={colors.danger} size={17} style={styles.smallButton} onPress={() => onDeleteBackup(backup)} />
              </View>
            </PlanningRow>
          ))}
        </Card>
      </ScrollScreen>

      <BottomSheetModal
        visible={budgetOpen}
        title="Budget limit"
        onClose={() => setBudgetOpen(false)}
        footer={<PrimaryButton icon="save" text="Save budget" onPress={saveBudget} disabled={busy || !budgetCategory || !budgetMonth} />}
      >
        <SelectButton title="Month" options={selectableMonths} value={budgetMonth} onChange={setBudgetMonth} label={monthLabel} />
        <SelectButton title="Category" options={selectableCategories} value={budgetCategory} onChange={setBudgetCategory} label={(category) => category} />
        <Field
          label="Limit amount"
          value={budgetAmount}
          onChangeText={setBudgetAmount}
          onBlur={() => setBudgetAmount(formatMoneyInput(Math.abs(parseMoneyInput(budgetAmount))))}
          keyboardType="decimal-pad"
        />
      </BottomSheetModal>

      <BottomSheetModal
        visible={accountOpen}
        title="Account"
        onClose={() => setAccountOpen(false)}
        footer={<PrimaryButton icon="save" text="Save account" onPress={saveAccount} disabled={busy || !accountName.trim()} />}
      >
        <Field label="Name" value={accountName} onChangeText={setAccountName} />
        <Field
          label="Opening balance"
          value={openingBalance}
          onChangeText={setOpeningBalance}
          onBlur={() => setOpeningBalance(formatMoneyInput(parseMoneyInput(openingBalance)))}
          keyboardType="decimal-pad"
        />
      </BottomSheetModal>
    </View>
  );
}

function PlanningRow({ children, last }: { children: ReactNode; last: boolean }) {
  const styles = useStyles();
  return <View style={[styles.row, !last && styles.rowDivider]}>{children}</View>;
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
