import { memo } from "react";
import { Pressable, Text, View } from "react-native";
import { billsDueSoon, billState, BillState, isBill } from "../../../domain/bills";
import { Subscription } from "../../../domain/subscriptions";
import { t } from "../../../i18n";
import { Card, IconButton, PillButton, SectionHeader, useCommonStyles } from "../../../shared/components";
import { formatVnd, maskAmount } from "../../../shared/format";
import { PRESSED_OPACITY } from "../../../shared/ui/common";
import { makeStyles, useTheme } from "../../../theme";
import { SubscriptionIcon } from "./brandIconLook";

/** When a bill is due, as the row says it. */
export function billStateText(state: BillState, dueDate: string) {
  if (state.kind === "overdue") return t("{{count}} days overdue", { count: state.days });
  if (state.kind === "today") return t("Due today");
  if (state.kind === "soon") return t("Due in {{count}} days · {{date}}", { count: state.days, date: dueDate.slice(0, 5) });
  return "";
}

/** A bill's next date for any list: overdue, today, soon, or "Due on 10/01". */
export function billLineText(bill: Subscription, today: string) {
  const state = billState(bill, today);
  if (state.kind === "later") return t("Due on {{date}}", { date: bill.nextRenewal });
  return billStateText(state, bill.nextRenewal);
}

/**
 * Home: first the bills closed from a reminder whose amount is not recorded yet ("Record expense"
 * opens the amount, prefilled with the usual one; × leaves it unrecorded),
 * then the bills that are overdue, due today or due within their reminder days, most urgent first,
 * each with "Mark paid" (the amount is asked, then the expense is recorded). Nothing shows when no
 * bill needs anything. `masked` hides the amounts.
 */
export const BillsDueCard = memo(function BillsDueCard({
  subscriptions,
  today,
  masked = false,
  onOpen,
  onPaid,
  onConfirm,
  onDismiss
}: {
  subscriptions: Subscription[];
  today: string;
  masked?: boolean;
  onOpen: () => void;
  onPaid: (bill: Subscription) => void;
  /** A bill closed from its reminder: its amount, then recorded (or not). */
  onConfirm: (bill: Subscription) => void;
  /** × on that item: it stays paid, nothing is recorded. */
  onDismiss: (bill: Subscription) => void;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const due = billsDueSoon(subscriptions, today);
  const toConfirm = subscriptions.filter((item) => isBill(item) && item.paidUnconfirmed);
  if (due.length === 0 && toConfirm.length === 0) return null;
  return (
    <>
      <SectionHeader title={t("Bills due")} actionText={t("Open")} actionIcon="chevron-right" onAction={onOpen} />
      <Card style={common.rowsCard}>
        {toConfirm.map((bill, index) => (
          <Pressable
            key={`confirm-${bill.uid}`}
            accessibilityRole="button"
            accessibilityLabel={t("Enter the amount paid for {{name}}", { name: bill.name })}
            style={({ pressed }) => [common.rowsCardRow, styles.row, (index < toConfirm.length - 1 || due.length > 0) && common.rowDivider, pressed && styles.pressed]}
            onPress={() => onConfirm(bill)}
          >
            <SubscriptionIcon plan={bill} size={32} />
            <View style={common.flex}>
              <Text style={common.rowTitle} numberOfLines={1}>
                {bill.name}
              </Text>
              <Text style={[common.rowMeta, { color: colors.accent }]} numberOfLines={2}>
                {t("Paid {{date}} · not recorded", { date: (bill.paidUnconfirmed ?? "").slice(0, 5) })}
              </Text>
              {/* Under the text, so the line keeps its width at 360dp. */}
              <View style={styles.actions}>
                <PillButton icon="edit" text={t("Record expense")} accessibilityLabel={t("Enter the amount paid for {{name}}", { name: bill.name })} onPress={() => onConfirm(bill)} />
              </View>
            </View>
            <IconButton icon="close" label={t("Don't record {{name}}", { name: bill.name })} color={colors.muted} onPress={() => onDismiss(bill)} />
          </Pressable>
        ))}
        {due.map(({ bill, state }, index) => {
          const tone = state.kind === "overdue" ? colors.dangerText : state.kind === "today" ? colors.warning : colors.muted;
          const when = billStateText(state, bill.nextRenewal);
          const amount = bill.amount > 0 ? maskAmount(formatVnd(bill.amount), masked) : "";
          return (
            <Pressable
              key={bill.uid}
              accessibilityRole="button"
              accessibilityLabel={[bill.name, when, amount].filter(Boolean).join(", ")}
              style={({ pressed }) => [common.rowsCardRow, styles.row, index < due.length - 1 && common.rowDivider, pressed && styles.pressed]}
              onPress={onOpen}
            >
              <SubscriptionIcon plan={bill} size={32} />
              <View style={common.flex}>
                <Text style={common.rowTitle} numberOfLines={1}>
                  {bill.name}
                </Text>
                <Text style={[common.rowMeta, { color: tone }, state.kind !== "soon" && styles.urgent]} numberOfLines={2}>
                  {amount ? `${when} · ${amount}` : when}
                </Text>
              </View>
              <PillButton icon="check" text={t("Mark paid")} accessibilityLabel={t("Mark {{name}} paid", { name: bill.name })} onPress={() => onPaid(bill)} />
            </Pressable>
          );
        })}
      </Card>
    </>
  );
});

const useStyles = makeStyles((theme) => {
  const { space, typography: type } = theme;
  return {
    row: { flexDirection: "row", alignItems: "center", gap: space.md },
    pressed: { opacity: PRESSED_OPACITY },
    urgent: { fontFamily: type.fontFamily.bold },
    actions: { flexDirection: "row", marginTop: space.sm }
  };
});
