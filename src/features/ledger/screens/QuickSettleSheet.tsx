import { useAccountLook } from "../components/accountLook";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { BankApp } from "../../../domain/bankApps";
import { settlePayAmount } from "../../../domain/quickPay";
import { DebtSummary, PaymentQrCode } from "../../../domain/types";
import { BottomSheetModal, ChipGroup, DateField, PrimaryButton, SecondaryButton, SelectButton, useCommonStyles } from "../../../shared/components";
import { addDaysToCsvDate, pickerDateToCsvDate } from "../../../shared/date";
import { formatVnd } from "../../../shared/format";
import { makeStyles, useTheme } from "../../../theme";
import { categoryLabel } from "../../../domain/category";
import { PaymentQrList } from "../components/PaymentQr";
import { t } from "../../../i18n";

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
  /** The person's payment QR codes: shown when the user is paying them. */
  qrCodes?: PaymentQrCode[];
  /**
   * Pay what this settle pays (settlePayAmount) into an account: by QR (QuickPaySheet), or straight
   * into a banking app (`launch`). Its "Transferred" records this settle, with this date and account.
   */
  onPay?: (code: PaymentQrCode, options: { launch?: BankApp; date: string; account: string }) => void;
  /** Banking apps offered under each account (BankApp ids, Settings). */
  bankApps?: string[];
  onBankAppsChange?: (ids: string[]) => void;
};

/**
 * Pays off what is left in one tap. Shows exactly what will be written to the ledger
 * before saving: an expense / income in the debt's category for pay-later debts, or a
 * move in the chosen account (not income or expense) for cash debts.
 */
export function QuickSettleSheet({ target, accounts, defaultAccount, busy, onClose, onConfirm, qrCodes, onPay, bankApps, onBankAppsChange }: QuickSettleSheetProps) {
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
  const dayWord = dateChoice === "today" ? t("today") : dateChoice === "yesterday" ? t("yesterday") : t("on {{date}}", { date });
  const look = useAccountLook();
  const accountOptions = Array.from(new Set([account, ...accounts, "Cash"].filter(Boolean)));
  const single = open.length === 1 ? open[0] : null;
  const net = collect - pay;
  // Only when this settle pays something out (not when they owe me as much or more).
  const payOut = onPay && settlePayAmount(open) > 0 ? onPay : undefined;
  // One direction: the whole amount. Both directions: what actually changes hands, and which way.
  const buttonText =
    collect > 0 && pay === 0
      ? t("Collect {{amount}}", { amount: formatVnd(collect) })
      : pay > 0 && collect === 0
        ? t("Pay {{amount}}", { amount: formatVnd(pay) })
        : net > 0
          ? t("Settle: collect {{amount}}", { amount: formatVnd(net) })
          : net < 0
            ? t("Settle: pay {{amount}}", { amount: formatVnd(-net) })
            : t("Settle: it evens out");
  const title = single
    ? single.direction === "they_owe_me"
      ? t("Collect from {{name}}", { name: target.personName })
      : t("Pay {{name}}", { name: target.personName })
    : t("Settle with {{name}}", { name: target.personName });

  return (
    <BottomSheetModal
      visible
      title={title}
      onClose={onClose}
      footer={
        <>
          <SecondaryButton icon="close" text={t("Cancel")} onPress={onClose} />
          <PrimaryButton
            icon="check"
            text={buttonText}
            onPress={() => onConfirm(date, account)}
            disabled={busy || open.length === 0}
          />
        </>
      }
    >
      <View style={styles.amountBlock}>
        <Text style={styles.amountLabel}>{open.length === 1 ? t("Still owed") : t("{{count}} open debts", { count: open.length })}</Text>
        {collect > 0 ? <Text style={[styles.amount, { color: colors.debtReceivable }]}>{t("They owe you {{amount}}", { amount: formatVnd(collect) })}</Text> : null}
        {pay > 0 ? <Text style={[styles.amount, { color: colors.debtPayable }]}>{t("You owe {{amount}}", { amount: formatVnd(pay) })}</Text> : null}
      </View>

      {pay > 0 && (qrCodes?.length ?? 0) > 0 ? (
        <View style={common.spaced}>
          <PaymentQrList
            codes={qrCodes ?? []}
            personName={target.personName}
            onPay={payOut ? (code) => payOut(code, { date, account }) : undefined}
            onOpenApp={payOut ? (code, app) => payOut(code, { launch: app, date, account }) : undefined}
            bankApps={bankApps}
            onBankAppsChange={onBankAppsChange}
          />
        </View>
      ) : null}

      <View style={styles.effects}>
        {open.map((debt) => (
          <Text key={debt.id} style={styles.effect}>
            {effectLine(debt, account, dayWord)}
          </Text>
        ))}
      </View>

      <View style={common.field}>
        <Text style={common.fieldLabel}>{t("Date")}</Text>
        <ChipGroup
          options={["today", "yesterday", "pick"] as DateChoice[]}
          value={dateChoice}
          onChange={setDateChoice}
          label={(choice) => (choice === "today" ? t("Today") : choice === "yesterday" ? t("Yesterday") : t("Pick date"))}
        />
      </View>
      {dateChoice === "pick" ? <DateField label={t("Paid on")} value={pickedDate} onChange={setPickedDate} /> : null}
      <SelectButton title={t("Account")} options={accountOptions} value={account} onChange={setAccount} label={look.label} leading={look.leading} />
    </BottomSheetModal>
  );
}

function effectLine(debt: DebtSummary, account: string, dayWord: string) {
  const amount = formatVnd(debt.remainingAmount);
  if (debt.kind === "deferred") {
    const flow = debt.direction === "they_owe_me" ? t("Income") : t("Expense");
    return t("Will record {{flow}} · {{category}} · {{amount}} in your ledger {{day}}.", { flow, category: categoryLabel(debt.category ?? "Other"), amount, day: dayWord });
  }
  return t(debt.direction === "they_owe_me" ? "Will record {{amount}} into {{account}}, not counted as income or expense." : "Will record {{amount}} from {{account}}, not counted as income or expense.", { amount, account });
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
