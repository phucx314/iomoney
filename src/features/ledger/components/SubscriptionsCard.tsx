import { memo } from "react";
import { Pressable, Text, View } from "react-native";
import { fixedCosts, isCounted, isDue, myFixedCosts, nextUp, Rates, renewalInfo, Subscription, SubscriptionMember, trialEndingSoon } from "../../../domain/subscriptions";
import { t } from "../../../i18n";
import { Card, GhostButton, Icon, NavRow, SectionHeader, useCommonStyles } from "../../../shared/components";
import { formatVnd, maskAmount } from "../../../shared/format";
import { PRESSED_OPACITY } from "../../../shared/ui/common";
import { makeStyles, softTint, useTheme } from "../../../theme";
import { SubscriptionIcon } from "./brandIconLook";
import { renewalText } from "./subscriptionText";

/** How many plans show as icons on the card, and their size. */
const CARD_ICONS = 3;
const CARD_ICON = 24;

const useStyles = makeStyles((theme) => {
  const { space, radius, typography: type } = theme;
  return {
    // Same frame as a NavRow: leading tile level with the first line, the chevron centred on the row.
    row: { flexDirection: "row", alignItems: "flex-start", gap: space.md },
    pressed: { opacity: PRESSED_OPACITY },
    lead: { width: 42, height: 42, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
    // "3 subscriptions" with the plans' icons at its end, so the amount gets a line of its own.
    topLine: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: CARD_ICON },
    count: { flex: 1, marginTop: 0 },
    icons: { flexDirection: "row", alignItems: "center", gap: space.xs },
    amount: { fontSize: type.size.bodyLarge, lineHeight: Math.round(type.size.bodyLarge * 1.3), marginTop: 2 },
    chevron: { alignSelf: "center" }
  };
});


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
  const theme = useTheme();
  const { colors } = theme;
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
  const shownPlans = subscriptions.filter(isCounted).slice(0, CARD_ICONS);
  const styles = useStyles();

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
          <Pressable
            style={({ pressed }) => [common.rowsCardRow, styles.row, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={due.length === 1 ? t("Check {{name}} renewal", { name: due[0].name }) : t("Open Subscriptions")}
            onPress={() => (due.length === 1 ? onSettle(due[0]) : onOpen())}
          >
            <View style={[styles.lead, { backgroundColor: softTint(theme, tint) }]}>
              <Icon name={due.length ? "warning" : "repeat"} size={20} color={tint} />
            </View>
            <View style={common.flex}>
              <View style={styles.topLine}>
                <Text style={[common.rowMeta, styles.count]} numberOfLines={1}>
                  {t("{{count}} subscriptions", { count: costs.count })}
                </Text>
                {/* The plans in use, as their icons. */}
                <View style={styles.icons}>
                  {shownPlans.map((plan) => (
                    <SubscriptionIcon key={plan.uid} plan={plan} size={CARD_ICON} />
                  ))}
                </View>
              </View>
              <Text style={[common.rowTitle, styles.amount]} numberOfLines={1}>
                {t("{{amount}}/month", { amount: money(myFixedCosts(subscriptions, members, rates).monthly) })}
              </Text>
              {line ? <Text style={common.rowMeta}>{line}</Text> : null}
            </View>
            <Icon name="chevron-right" size={18} color={colors.muted} style={styles.chevron} />
          </Pressable>
        </Card>
      )}
    </>
  );
});
