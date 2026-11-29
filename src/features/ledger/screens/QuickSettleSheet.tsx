import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { DebtSummary } from "../../../domain/types";
import { BottomSheetModal, ChipGroup, DateField, PrimaryButton, SecondaryButton, SelectButton, useCommonStyles } from "../../../shared/components";
import { addDaysToCsvDate, pickerDateToCsvDate } from "../../../shared/date";
import { formatVnd } from "../../../shared/format";
import { makeStyles, useTheme } from "../../../theme";

/** One debt ("Pay all" on a row) or every open debt with one person ("Settle with X"). */
export type QuickSettleTarget = { personName: string; debts: DebtSummary[] };

type DateChoice = "today" | "yesterday" | "pick";

type QuickSettleSheetProps = {
  target: QuickSettleTarget | null;
  accounts: string[];
  defaultAccount: string;
  busy: boolean;
  onClose: () => void;
  onConfirm: (date: string, account: string) => void;
};

/**
 * Pays off what is left in one tap. Shows exactly what will be written to the ledger
 * before saving: an expense / income in the debt's category for pay-later debts, or a
 * move in the chosen account (not income or expense) for cash debts.
 */
export function QuickSettleSheet({ target, accounts, defaultAccount, busy, onClose, onConfirm }: QuickSettleSheetProps) {
  const common = useCommonStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  const today = pickerDateToCsvDate(new Date());
  const [dateChoice, setDateChoice] = useState<DateChoice>("today");
  const [pickedDate, setPickedDate] = useState(today);
  const [account, setAccount] = useState(defaultAccount);

  useEffect(() => {
    if (!target) return;
    setDateChoice("today");
    setPickedDate(today);
    setAccount(defaultAccount);
  }, [target]);

  if (!target) return null;
  const open = target.debts.filter((debt) => debt.remainingAmount > 0);
  const collect = open.filter((debt) => debt.direction === "they_owe_me").reduce((sum, debt) => sum + debt.remainingAmount, 0);
  const pay = open.filter((debt) => debt.direction === "i_owe_them").reduce((sum, debt) => sum + debt.remainingAmount, 0);
  const date = dateChoice === "today" ? today : dateChoice === "yesterday" ? addDaysToCsvDate(today, -1) : pickedDate;
  const dayWord = dateChoice === "today" ? "today" : dateChoice === "yesterday" ? "yesterday" : `on ${date}`;
  const accountOptions = Array.from(new Set([account, ...accounts, "Cash"].filter(Boolean)));
  const single = open.length === 1 ? open[0] : null;
  const verb = collect > 0 && pay === 0 ? "Collect" : pay > 0 && collect === 0 ? "Pay" : "Settle";
  const net = collect - pay;
  const title = single ? (single.direction === "they_owe_me" ? `Collect from ${target.personName}` : `Pay ${target.personName}`) : `Settle with ${target.personName}`;

  return (
    <BottomSheetModal
      visible
      title={title}
      onClose={onClose}
      footer={
        <>
          <SecondaryButton icon="close" text="Cancel" onPress={onClose} />
          <PrimaryButton
            icon="check"
            text={verb === "Settle" ? `Settle ${formatVnd(Math.abs(net))}` : `${verb} ${formatVnd(collect + pay)}`}
            onPress={() => onConfirm(date, account)}
            disabled={busy || open.length === 0}
          />
        </>
      }
    >
      <View style={styles.amountBlock}>
        <Text style={styles.amountLabel}>{open.length === 1 ? "Still owed" : `${open.length} open debts`}</Text>
        {collect > 0 ? <Text style={[styles.amount, { color: colors.debtReceivable }]}>They owe you {formatVnd(collect)}</Text> : null}
        {pay > 0 ? <Text style={[styles.amount, { color: colors.debtPayable }]}>You owe {formatVnd(pay)}</Text> : null}
      </View>

      <View style={styles.effects}>
        {open.map((debt) => (
          <Text key={debt.id} style={styles.effect}>
            {effectLine(debt, account, dayWord)}
          </Text>
        ))}
      </View>

      <View style={common.field}>
        <Text style={common.fieldLabel}>Date</Text>
        <ChipGroup
          options={["today", "yesterday", "pick"] as DateChoice[]}
          value={dateChoice}
          onChange={setDateChoice}
          label={(choice) => (choice === "today" ? "Today" : choice === "yesterday" ? "Yesterday" : "Pick date")}
        />
      </View>
      {dateChoice === "pick" ? <DateField label="Paid on" value={pickedDate} onChange={setPickedDate} /> : null}
      <SelectButton title="Account" options={accountOptions} value={account} onChange={setAccount} />
    </BottomSheetModal>
  );
}

function effectLine(debt: DebtSummary, account: string, dayWord: string) {
  const amount = formatVnd(debt.remainingAmount);
  if (debt.kind === "deferred") {
    const flow = debt.direction === "they_owe_me" ? "Income" : "Expense";
    return `Will record ${flow} · ${debt.category ?? "Other"} · ${amount} in your ledger ${dayWord}.`;
  }
  return `Will record ${amount} ${debt.direction === "they_owe_me" ? "into" : "from"} ${account}, not counted as income or expense.`;
}

const useStyles = makeStyles((t) => ({
  amountBlock: { gap: 2, marginBottom: t.space.sm },
  amountLabel: { color: t.colors.subtle, fontSize: t.typography.size.label, fontFamily: t.typography.fontFamily.bold, textTransform: "uppercase" },
  amount: { fontSize: t.typography.size.bodyLarge + 4, fontFamily: t.typography.fontFamily.extraBold },
  effects: {
    gap: t.space.xs,
    padding: t.space.md,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surfaceSoft,
    marginBottom: t.space.md
  },
  effect: { color: t.colors.text, fontSize: t.typography.size.body, fontFamily: t.typography.fontFamily.medium, lineHeight: 20 }
}));
