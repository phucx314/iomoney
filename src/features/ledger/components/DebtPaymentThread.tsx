import { createContext, useContext } from "react";
import { Pressable, StyleProp, Text, View, ViewStyle } from "react-native";
import { DebtPaymentHistory } from "../../../domain/types";
import { Icon, TreeBranch } from "../../../shared/components";
import { shortCsvDate } from "../../../shared/date";
import { formatVnd } from "../../../shared/format";
import type { IconName } from "../../../shared/icons/Icon";
import { makeStyles, useTheme } from "../../../theme";
import { markRoom } from "../../../shared/markRoom";
import { t } from "../../../i18n";

/** Height of one payment line: its elbow meets it half way down. */
export const PAYMENT_LINE = 36;

/** "Add to ledger" on a legacy payment, handed down to every payment list without threading it through each row. */
export const LegacyPaymentAction = createContext<(payment: DebtPaymentHistory) => void>(() => undefined);

/**
 * A debt's payments on a thread of their own, hanging off the line at `lineX` (the centre of
 * the debt's mark or the person's photo): one line each, or "No payment history.". Used under
 * a debt on a person's thread and under a person of a split.
 */
export function DebtPaymentThread({
  payments,
  today,
  lineX,
  onCollapse,
  onOpenPaymentEdit,
  style
}: {
  payments: DebtPaymentHistory[];
  /** dd/MM/yyyy, for short dates. */
  today: string;
  lineX: number;
  /** Tapping the thread's line folds it. */
  onCollapse: () => void;
  onOpenPaymentEdit: (payment: DebtPaymentHistory) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  return (
    <TreeBranch lineX={lineX} anchorY={PAYMENT_LINE / 2} onCollapse={onCollapse} style={[styles.branch, style]}>
      {payments.length === 0 ? (
        <Text style={styles.empty}>{t("No payment history.")}</Text>
      ) : (
        payments.map((payment) => <PaymentLine key={payment.id} payment={payment} today={today} onPress={() => onOpenPaymentEdit(payment)} />)
      )}
    </TreeBranch>
  );
}

/** One payment on a debt's thread, in one line: date, note, amount (and "+" to add an old one to the ledger). */
function PaymentLine({ payment, today, onPress }: { payment: DebtPaymentHistory; today: string; onPress: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const addToLedger = useContext(LegacyPaymentAction);
  const note = payment.note || t("Payment");
  const date = shortCsvDate(payment.date, today);
  const amount = formatVnd(payment.amount);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[date, note, amount, payment.legacy ? t("Legacy, not in ledger") : null].filter(Boolean).join(", ")}
      style={({ pressed }) => [styles.line, pressed && styles.pressed]}
      onPress={onPress}
    >
      <Text style={styles.date}>{date}</Text>
      <Text style={styles.note} numberOfLines={1}>
        {note}
      </Text>
      <Text style={[styles.amount, { color: colors.debtReceivable }]} numberOfLines={1}>
        {amount}
      </Text>
      {/* In the chevron column on the right, so the note keeps its width and the amount stays in line. */}
      {payment.legacy ? (
        <View style={styles.legacyAdd}>
          <ActionPill icon="add" color={colors.accent} accessibilityLabel={t("Add this old payment to the ledger")} onPress={() => addToLedger(payment)} />
        </View>
      ) : null}
    </Pressable>
  );
}

/** Small outlined action on a debt row ("Collect all"); icon only when there is no text. */
export function ActionPill({
  icon,
  text,
  color,
  accessibilityLabel,
  onPress
}: {
  icon: IconName;
  text?: string;
  color: string;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={7}
      style={({ pressed }) => [styles.pill, !text && styles.pillIcon, { borderColor: color }, pressed && styles.pressed]}
      onPress={(event) => {
        event.stopPropagation();
        onPress();
      }}
    >
      <Icon name={icon} size={14} color={color} />
      {text ? (
        <Text style={[styles.pillText, { color }]} numberOfLines={1}>
          {text}
        </Text>
      ) : null}
    </Pressable>
  );
}

const useStyles = makeStyles((theme) => {
  const { colors: c, space, radius, typography: type } = theme;
  const f = type.fontFamily;
  return {
    pressed: { backgroundColor: c.surfaceSoft },
    branch: { paddingBottom: space.xs },
    // Amounts end where the debt amounts above end (before the chevron column).
    line: { minHeight: PAYMENT_LINE, paddingRight: space.lg + 24 + space.md, flexDirection: "row", alignItems: "center", gap: space.sm },
    date: { color: c.muted, fontSize: type.size.label, fontFamily: f.medium, includeFontPadding: false },
    note: { flex: 1, color: c.text, fontSize: type.size.label, fontFamily: f.medium, includeFontPadding: false, ...markRoom(type.size.label) },
    amount: { flexShrink: 0, fontSize: type.size.label, fontFamily: f.bold, includeFontPadding: false },
    // Centred on the 24dp chevron column (space.lg from the right edge).
    legacyAdd: { position: "absolute", top: 0, bottom: 0, right: space.lg + 12 - 15, justifyContent: "center" },
    empty: { minHeight: PAYMENT_LINE, lineHeight: PAYMENT_LINE, color: c.muted, fontSize: type.size.label, fontFamily: f.medium },
    pill: {
      maxWidth: "100%",
      height: 30,
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: space.sm + 2,
      borderRadius: radius.round,
      borderWidth: 1,
      backgroundColor: c.surface
    },
    pillIcon: { width: 30, paddingHorizontal: 0, justifyContent: "center" },
    pillText: { flexShrink: 1, fontSize: type.size.label, fontFamily: f.bold }
  };
});
