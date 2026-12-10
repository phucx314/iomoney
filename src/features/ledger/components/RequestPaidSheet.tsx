import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { owedAfter, wholeAmount } from "../../../domain/requestQr";
import { t } from "../../../i18n";
import { AmountField, BottomSheetModal, Icon, PrimaryButton, SecondaryButton, useCommonStyles } from "../../../shared/components";
import { formatVnd } from "../../../shared/format";
import { formatMoneyInput, parseMoneyInput } from "../../../shared/moneyInput";
import { makeStyles, useTheme } from "../../../theme";

export type RequestPaidPrompt = {
  code: string;
  /** As shown in the app. */
  personName: string;
  /** What the bank's notification showed (else what the QR asked for). */
  amount: number;
  /** What the QR asked for. */
  expected: number;
  /** The most this can pay back: what is left of the debt, or of everything the person owes me. */
  owed: number;
  /** When the notification came, ISO time. */
  matchedAt: string;
};

/**
 * "Lan paid you 1.500.000đ?": a bank notification held a request's code. Nothing is recorded until
 * the user taps Record; the amount can be changed first (the bank may show another one). Skip forgets
 * the code. More than what is owed cannot be recorded here.
 */
export function RequestPaidSheet({
  prompt,
  busy,
  onRecord,
  onSkip
}: {
  prompt: RequestPaidPrompt | null;
  busy: boolean;
  onRecord: (amount: number) => void;
  onSkip: () => void;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const [amountText, setAmountText] = useState("");
  const [amount, setAmount] = useState(0);

  useEffect(() => {
    if (!prompt) return;
    const start = wholeAmount(prompt.amount);
    setAmount(start);
    setAmountText(start > 0 ? formatMoneyInput(start) : "");
  }, [prompt?.code]);

  // What is still owed once this amount is recorded, as it is typed.
  const after = owedAfter(prompt?.owed ?? 0, amount);
  const tooMuch = after.kind === "over";
  const time = prompt?.matchedAt ? new Date(prompt.matchedAt) : null;
  const clock = time ? `${String(time.getHours()).padStart(2, "0")}:${String(time.getMinutes()).padStart(2, "0")}` : "";

  return (
    <BottomSheetModal
      visible={Boolean(prompt)}
      title={prompt ? t("{{name}} paid you back?", { name: prompt.personName }) : ""}
      onClose={onSkip}
      footer={
        <>
          <SecondaryButton icon="close" text={t("Skip")} onPress={onSkip} disabled={busy} />
          <PrimaryButton icon="check" text={t("Record")} onPress={() => onRecord(amount)} disabled={busy || amount <= 0 || tooMuch} />
        </>
      }
    >
      {prompt ? (
        <View style={styles.body}>
          <View style={styles.ask}>
            <Text style={styles.amount} numberOfLines={1} adjustsFontSizeToFit>
              {formatVnd(amount)}
            </Text>
            <View style={styles.hintRow}>
              <Icon name="bell" size={14} color={colors.muted} />
              <Text style={styles.hintText}>
                {clock
                  ? t("A bank notification at {{time}} shows money with the code {{code}}.", { time: clock, code: prompt.code })
                  : t("A bank notification shows money with the code {{code}}.", { code: prompt.code })}
              </Text>
            </View>
            {wholeAmount(prompt.amount) !== wholeAmount(prompt.expected) ? (
              <Text style={styles.hintText}>{t("You asked for {{amount}}.", { amount: formatVnd(prompt.expected) })}</Text>
            ) : null}
          </View>
          <AmountField
            label={t("Amount received")}
            value={amountText}
            hint={after.kind === "left" ? (after.amount === 0 ? t("Pays it off in full") : t("Left after this: {{amount}}", { amount: formatVnd(after.amount) })) : undefined}
            error={tooMuch ? t("More than {{name}} owes you. Record it from the debt instead.", { name: prompt.personName }) : undefined}
            onChangeText={(value) => {
              setAmountText(value);
              setAmount(wholeAmount(Math.abs(parseMoneyInput(value))));
            }}
            onBlur={() => setAmountText(amount > 0 ? formatMoneyInput(amount) : "")}
            calculatorValue={amount}
            onCalculatorApply={(value) => {
              const whole = wholeAmount(value);
              setAmount(whole);
              setAmountText(whole > 0 ? formatMoneyInput(whole) : "");
            }}
          />
          <Text style={common.hint}>{t("Record saves it as a payment back on the debt, with Undo. Skip records nothing.")}</Text>
        </View>
      ) : null}
    </BottomSheetModal>
  );
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, typography: type } = t;
  const f = type.fontFamily;
  return {
    body: { gap: space.md },
    ask: { alignItems: "center", gap: space.xs },
    amount: { color: c.debtReceivable, fontSize: type.size.hero, fontFamily: f.extraBold, includeFontPadding: false },
    hintRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.xs },
    hintText: { flexShrink: 1, color: c.muted, fontSize: type.size.caption, fontFamily: f.medium, textAlign: "center" }
  };
});
