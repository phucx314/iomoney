import { memo } from "react";
import { Pressable, Text, View } from "react-native";
import { fixedCosts, isDue, myFixedCosts, nextUp, Rates, renewalInfo, Subscription, SubscriptionMember, trialEndingSoon } from "../../../domain/subscriptions";
import { t } from "../../../i18n";
import { Card, Icon, useCommonStyles } from "../../../shared/components";
import { formatVnd } from "../../../shared/format";
import { PRESSED_OPACITY } from "../../../shared/ui/common";
import { makeStyles, softTint, useTheme } from "../../../theme";
import { renewalText } from "./subscriptionText";

/** What a hidden amount shows (the Home screen's "hide amounts" mode). */
export const MASKED_AMOUNT = "••••••";
/** Size of the card's leading icon. */
const ICON_SIZE = 20;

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
  const styles = useStyles();
  const common = useCommonStyles();
  const theme = useTheme();
  const { colors } = theme;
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
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={empty ? t("Add a subscription") : t("Open Subscriptions")}
      onPress={() => (due.length === 1 ? onSettle(due[0]) : onOpen())}
      style={({ pressed }) => [common.spacedLarge, pressed && { opacity: PRESSED_OPACITY }]}
    >
      <Card style={styles.card}>
        <View style={[styles.icon, { backgroundColor: softTint(theme, tint) }]}>
          <Icon name={due.length ? "warning" : "repeat"} size={ICON_SIZE} color={tint} />
        </View>
        <View style={common.flex}>
          {empty ? (
            <>
              <Text style={common.rowTitle}>{t("Track subscriptions")}</Text>
              <Text style={common.rowMeta}>{t("See what Netflix, Spotify... cost each month")}</Text>
            </>
          ) : (
            <>
              <Text style={common.rowTitle} numberOfLines={2}>
                {t("{{count}} subscriptions · {{amount}}/month", { count: costs.count, amount: money(myFixedCosts(subscriptions, members, rates).monthly) })}
              </Text>
              {line ? (
                <Text style={[common.rowMeta, due.length || trial ? { color: due.length ? colors.warning : colors.expense } : null]} numberOfLines={2}>
                  {line}
                </Text>
              ) : null}
            </>
          )}
        </View>
        <Icon name={empty ? "add" : "chevron-right"} size={18} color={colors.muted} />
      </Card>
    </Pressable>
  );
});

const useStyles = makeStyles((t) => {
  const { space, radius, sizing } = t;
  return {
    card: { flexDirection: "row", alignItems: "center", gap: space.md },
    icon: { width: sizing.iconButton, height: sizing.iconButton, borderRadius: radius.md, alignItems: "center", justifyContent: "center" }
  };
});
