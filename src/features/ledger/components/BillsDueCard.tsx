import { memo } from "react";
import { Pressable, Text, View } from "react-native";
import { billsDueSoon, billState, BillState } from "../../../domain/bills";
import { Subscription } from "../../../domain/subscriptions";
import { t } from "../../../i18n";
import { Card, PillButton, SectionHeader, useCommonStyles } from "../../../shared/components";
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
 * Home: bills that are overdue, due today or due within their reminder days, most urgent first,
 * each with "Paid" (the amount is asked, then the expense is recorded). Nothing shows when no bill
 * is near. `masked` hides the amounts.
 */
export const BillsDueCard = memo(function BillsDueCard({
  subscriptions,
  today,
  masked = false,
  onOpen,
  onPaid
}: {
  subscriptions: Subscription[];
  today: string;
  masked?: boolean;
  onOpen: () => void;
  onPaid: (bill: Subscription) => void;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const due = billsDueSoon(subscriptions, today);
  if (due.length === 0) return null;
  return (
    <>
      <SectionHeader title={t("Bills due")} actionText={t("Open")} actionIcon="chevron-right" onAction={onOpen} />
      <Card style={common.rowsCard}>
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
    urgent: { fontFamily: type.fontFamily.bold }
  };
});
