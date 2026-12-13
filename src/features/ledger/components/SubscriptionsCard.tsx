import { memo } from "react";
import { View } from "react-native";
import { fixedCosts, isDue, myFixedCosts, nextUp, Rates, renewalInfo, Subscription, SubscriptionMember, trialEndingSoon } from "../../../domain/subscriptions";
import { t } from "../../../i18n";
import { Card, GhostButton, NavRow, SectionHeader, useCommonStyles } from "../../../shared/components";
import { formatVnd, maskAmount } from "../../../shared/format";
import { useTheme } from "../../../theme";
import { renewalText } from "./subscriptionText";


/**
 * The Home section for subscriptions: a header that opens the Subscriptions page, then a card with
 * how many are running, what they cost a month and the one that renews next; renewals waiting for
 * an answer and trials about to end come first. With none running (none at all, or all paused or
 * cancelled), a short invite with an add button instead. `masked` hides the amounts.
 */
export const SubscriptionsCard = memo(function SubscriptionsCard({
  subscriptions,
  members = [],
  rates = {},
  today,
  masked = false,
  onOpen,
  onAdd,
  onSettle
}: {
  subscriptions: Subscription[];
  /** People sharing subscriptions: the card then shows my part. */
  members?: SubscriptionMember[];
  rates?: Rates;
  today: string;
  masked?: boolean;
  onOpen: () => void;
  /** Opens the add-subscription sheet (the empty card's button). */
  onAdd: () => void;
  /** The first renewal waiting for an answer. */
  onSettle: (item: Subscription) => void;
}) {
  const common = useCommonStyles();
  const { colors } = useTheme();
  // Hidden with the other totals (the header's eye button).
  const money = (value: number) => maskAmount(formatVnd(value), masked);
  const costs = fixedCosts(subscriptions, rates);
  const due = subscriptions.filter((item) => isDue(item, today));
  const trial = subscriptions.find((item) => trialEndingSoon(item, today));
  const next = nextUp(subscriptions, today);
  const tint = due.length ? colors.warning : colors.accent;
  // Nothing running: "0 subscriptions · 0đ/month" says nothing, so invite instead. A renewal still
  // waiting for an answer (an active one) keeps the normal card.
  const idle = costs.count === 0 && due.length === 0;

  const line = due.length
    ? due.length === 1
      ? t("{{name}} renewed: was it charged?", { name: due[0].name })
      : t("{{count}} renewals to check", { count: due.length })
    : trial
      ? t("{{name}}: {{when}}", { name: trial.name, when: renewalText(renewalInfo(trial, today), today).toLocaleLowerCase() })
      : next
        ? t("{{name}}: {{when}}", { name: next.name, when: renewalText(renewalInfo(next, today), today).toLocaleLowerCase() })
        : "";

  return (
    <>
      <SectionHeader title={t("Subscriptions")} actionText={t("Open")} actionIcon="chevron-right" onAction={onOpen} />
      {idle ? (
        <Card style={common.rowsCard}>
          <NavRow
            icon="repeat"
            title={subscriptions.length ? t("No active subscriptions") : t("No subscriptions yet")}
            subtitle={
              subscriptions.length
                ? t("{{count}} paused or cancelled", { count: subscriptions.length })
                : t("Add Netflix, Spotify... to see what they cost each month.")
            }
            last
          />
          <View style={common.rowsCardFooter}>
            <GhostButton icon="add" text={t("Add a subscription")} onPress={onAdd} />
          </View>
        </Card>
      ) : (
        <Card style={common.rowsCard}>
          <NavRow
            icon={due.length ? "warning" : "repeat"}
            tint={tint}
            title={t("{{count}} subscriptions · {{amount}}/month", { count: costs.count, amount: money(myFixedCosts(subscriptions, members, rates).monthly) })}
            subtitle={line || undefined}
            accessibilityLabel={due.length === 1 ? t("Check {{name}} renewal", { name: due[0].name }) : t("Open Subscriptions")}
            onPress={() => (due.length === 1 ? onSettle(due[0]) : onOpen())}
            last
          />
        </Card>
      )}
    </>
  );
});
