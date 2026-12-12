import { memo } from "react";
import { fixedCosts, isDue, myFixedCosts, nextUp, Rates, renewalInfo, Subscription, SubscriptionMember, trialEndingSoon } from "../../../domain/subscriptions";
import { t } from "../../../i18n";
import { Card, Icon, NavRow, useCommonStyles } from "../../../shared/components";
import { formatVnd } from "../../../shared/format";
import { useTheme } from "../../../theme";
import { renewalText } from "./subscriptionText";

/** What a hidden amount shows (the Home screen's "hide amounts" mode). */
export const MASKED_AMOUNT = "••••••";

/**
 * The Home card for subscriptions: how many, what they cost a month, and the one that renews next;
 * renewals waiting for an answer and trials about to end come first. Without any, a short invite.
 * `masked` hides the amounts.
 */
export const SubscriptionsCard = memo(function SubscriptionsCard({
  subscriptions,
  members = [],
  rates = {},
  today,
  masked = false,
  onOpen,
  onSettle
}: {
  subscriptions: Subscription[];
  /** People sharing subscriptions: the card then shows my part. */
  members?: SubscriptionMember[];
  rates?: Rates;
  today: string;
  masked?: boolean;
  onOpen: () => void;
  /** The first renewal waiting for an answer. */
  onSettle: (item: Subscription) => void;
}) {
  const common = useCommonStyles();
  const { colors } = useTheme();
  const money = (value: number) => (masked ? MASKED_AMOUNT : formatVnd(value));
  const costs = fixedCosts(subscriptions, rates);
  const due = subscriptions.filter((item) => isDue(item, today));
  const trial = subscriptions.find((item) => trialEndingSoon(item, today));
  const next = nextUp(subscriptions, today);
  const empty = subscriptions.length === 0;
  const tint = due.length ? colors.warning : colors.accent;

  const line = due.length
    ? due.length === 1
      ? t("{{name}} renewed: was it charged?", { name: due[0].name })
      : t("{{count}} renewals to check", { count: due.length })
    : trial
      ? t("{{name}}: {{when}}", { name: trial.name, when: renewalText(renewalInfo(trial, today)).toLocaleLowerCase() })
      : next
        ? t("{{name}}: {{when}}", { name: next.name, when: renewalText(renewalInfo(next, today)).toLocaleLowerCase() })
        : "";

  return (
    <Card style={[common.rowsCard, common.spacedLarge]}>
      <NavRow
        icon={due.length ? "warning" : "repeat"}
        tint={tint}
        title={empty ? t("Track subscriptions") : t("{{count}} subscriptions · {{amount}}/month", { count: costs.count, amount: money(myFixedCosts(subscriptions, members, rates).monthly) })}
        subtitle={empty ? t("See what Netflix, Spotify... cost each month") : line || undefined}
        trailing={empty ? <Icon name="add" size={18} color={colors.muted} /> : undefined}
        accessibilityLabel={empty ? t("Add a subscription") : due.length === 1 ? t("Check {{name}} renewal", { name: due[0].name }) : t("Open Subscriptions")}
        onPress={() => (due.length === 1 ? onSettle(due[0]) : onOpen())}
        last
      />
    </Card>
  );
});
