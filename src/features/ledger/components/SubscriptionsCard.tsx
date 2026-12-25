import { memo } from "react";
import { Pressable, Text, View } from "react-native";
import { fixedCosts, isCounted, isDue, myFixedCosts, nextUp, Rates, renewalInfo, Subscription, SubscriptionMember, trialEndingSoon } from "../../../domain/subscriptions";
import { t } from "../../../i18n";
import { Card, GhostButton, Icon, NavRow, SectionHeader, useCommonStyles } from "../../../shared/components";
import { formatVnd, maskAmount } from "../../../shared/format";
import { PRESSED_OPACITY } from "../../../shared/ui/common";
import { makeStyles, useTheme } from "../../../theme";
import { markMargins } from "../../../shared/markRoom";
import { SubscriptionIcon } from "./brandIconLook";
import { renewalText, renewalUrgency } from "./subscriptionText";

/** How many plans show as icons on the card, their size and how much each tucks under the one before. */
const CARD_ICONS = 3;
const CARD_ICON = 22;
const ICON_OVERLAP = 7;
/** The ring around each icon in the stack, in the card's colour, so overlapped icons stay apart. */
const ICON_RING = 2;

const useStyles = makeStyles((theme) => {
  const { space, radius, colors: c, typography: type } = theme;
  return {
    pressed: { opacity: PRESSED_OPACITY },
    // The summary: the plans and their count, then the monthly amount; the chevron centred on it.
    summary: { flexDirection: "row", alignItems: "center", gap: space.md },
    countLine: { flexDirection: "row", alignItems: "center", gap: space.sm },
    count: { flexShrink: 1, ...markMargins(type.size.label, Math.round(type.size.label * 1.35), { top: 0 }) },
    stack: { flexDirection: "row", alignItems: "center" },
    stackIcon: { borderRadius: radius.round, borderWidth: ICON_RING, borderColor: c.surface },
    stackIconTucked: { marginLeft: -ICON_OVERLAP },
    // The same figure as the Debts tiles below it.
    amountLine: { flexDirection: "row", alignItems: "baseline", marginTop: space.xs },
    amount: {
      flexShrink: 1,
      fontSize: type.size.title + 1,
      fontFamily: type.fontFamily.numeric,
      fontVariant: ["lining-nums" as const],
      letterSpacing: type.letterSpacing.tight,
      includeFontPadding: false
    },
    perMonth: { ...markMargins(type.size.label, Math.round(type.size.label * 1.35), { top: 0 }), marginLeft: 2 },
    // What comes next, under a divider: quiet unless it is near or waiting for an answer.
    footer: { paddingVertical: space.md, borderTopWidth: 1, borderTopColor: c.divider },
    footerLine: { flexDirection: "row", alignItems: "center", gap: space.xs },
    footerText: { flexShrink: 1, ...markMargins(type.size.label, Math.round(type.size.label * 1.35), { top: 0 }) },
    // Today, tomorrow or waiting for an answer: a small tag, as in the Subscriptions list.
    footerTag: { alignSelf: "flex-start", paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.round },
    footerTagText: { fontFamily: type.fontFamily.bold }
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
  const { colors } = useTheme();
  // Hidden with the other totals (the header's eye button).
  const money = (value: number) => maskAmount(formatVnd(value), masked);
  const costs = fixedCosts(subscriptions, rates);
  const due = subscriptions.filter((item) => isDue(item, today));
  const trial = subscriptions.find((item) => trialEndingSoon(item, today));
  const next = nextUp(subscriptions, today);
  // Nothing running: "0 subscriptions · 0đ/month" says nothing, so invite instead. A renewal still
  // waiting for an answer (an active one) keeps the normal card.
  const idle = costs.count === 0 && due.length === 0;
  const shownPlans = subscriptions.filter(isCounted).slice(0, CARD_ICONS);
  const styles = useStyles();

  // The line under the divider and how much it stands out (renewalUrgency, as in the Subscriptions list).
  const upcoming = trial ?? next;
  const urgency = due.length ? "now" : upcoming ? renewalUrgency(renewalInfo(upcoming, today)) : null;
  const line = due.length
    ? due.length === 1
      ? t("{{name}} renewed: was it charged?", { name: due[0].name })
      : t("{{count}} renewals to check", { count: due.length })
    : upcoming
      ? t("{{name}}: {{when}}", { name: upcoming.name, when: renewalText(renewalInfo(upcoming, today), today).toLocaleLowerCase() })
      : "";
  const lineColor = urgency ? colors.warning : colors.muted;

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
            style={({ pressed }) => pressed && styles.pressed}
            accessibilityRole="button"
            accessibilityLabel={due.length === 1 ? t("Check {{name}} renewal", { name: due[0].name }) : t("Open Subscriptions")}
            onPress={() => (due.length === 1 ? onSettle(due[0]) : onOpen())}
          >
            <View style={[common.rowsCardRow, styles.summary]}>
              <View style={common.flex}>
                <View style={styles.countLine}>
                  {/* The plans in use, as a small stack of their icons. */}
                  <View style={styles.stack}>
                    {shownPlans.map((plan, index) => (
                      <View key={plan.uid} style={[styles.stackIcon, index > 0 && styles.stackIconTucked, { zIndex: CARD_ICONS - index }]}>
                        <SubscriptionIcon plan={plan} size={CARD_ICON} />
                      </View>
                    ))}
                  </View>
                  <Text style={[common.rowMeta, styles.count]} numberOfLines={1}>
                    {t("{{count}} subscriptions", { count: costs.count })}
                  </Text>
                </View>
                <View style={styles.amountLine}>
                  <Text style={[styles.amount, { color: masked ? colors.muted : colors.text }]} numberOfLines={1}>
                    {money(myFixedCosts(subscriptions, members, rates).monthly)}
                  </Text>
                  <Text style={[common.rowMeta, styles.perMonth]}>{t("/month")}</Text>
                </View>
              </View>
              <Icon name="chevron-right" size={18} color={colors.muted} />
            </View>
            {line ? (
              <View style={styles.footer}>
                <View style={[styles.footerLine, urgency === "now" && [styles.footerTag, { backgroundColor: colors.warningSoft }]]}>
                  <Icon name={due.length ? "repeat" : "clock"} size={14} color={lineColor} />
                  <Text style={[common.rowMeta, styles.footerText, { color: lineColor }, urgency === "now" && styles.footerTagText]} numberOfLines={2}>
                    {line}
                  </Text>
                </View>
              </View>
            ) : null}
          </Pressable>
        </Card>
      )}
    </>
  );
});
