import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  fixedCosts,
  isCounted,
  isDue,
  myFixedCosts,
  Rates,
  SubscriptionMember,
  renewalInfo,
  sortSubscriptions,
  Subscription,
  SUBSCRIPTION_STATUSES,
  SubscriptionStatus
} from "../../../domain/subscriptions";
import { t } from "../../../i18n";
import {
  Card,
  CategoryIcon,
  ChipScroller,
  EmptyState,
  Icon,
  IconButton,
  PrimaryButton,
  ScreenHeader,
  ScrollScreen,
  SectionHeader,
  SignalCard,
  useCommonStyles
} from "../../../shared/components";
import { formatVnd } from "../../../shared/format";
import { HINT_LINE, PRESSED_OPACITY } from "../../../shared/ui/common";
import { makeStyles, useTheme } from "../../../theme";
import { markMargins } from "../../../shared/markRoom";
import { HelpButton, HelpNote } from "../components/HelpTip";
import { isBill } from "../../../domain/bills";
import { billLineText } from "../components/BillsDueCard";
import { SubscriptionIcon } from "../components/brandIconLook";
import type { CardWarning } from "../../../domain/accounts";
import { cardWarningPlans, cardWarningTitle } from "../components/accountText";
import { StatusPill } from "../components/SubscriptionSheets";
import { dueQuestion, priceText, renewalText, renewalUrgency, statusLabel, vndEstimate } from "../components/subscriptionText";

type Filter = "all" | SubscriptionStatus;

/**
 * Subscriptions (reached from the Home card and from Planning): what they cost a month and a year,
 * renewals waiting for an answer, trials about to end, and every subscription by its next date.
 */
export function SubscriptionsScreen({
  subscriptions,
  members,
  rates,
  today,
  onBack,
  onAdd,
  onOpen,
  onSettle,
  cardWarnings = [],
  onOpenAccounts,
  scrollOffset,
  onScrollOffsetChange
}: {
  subscriptions: Subscription[];
  /** People sharing subscriptions: the fixed costs then show my part and all plans apart. */
  members: SubscriptionMember[];
  rates: Rates;
  today: string;
  onBack: () => void;
  onAdd: () => void;
  onOpen: (item: Subscription) => void;
  onSettle: (item: Subscription) => void;
  /** Cards that expire or are locked/closed while plans are still charged to them (suggestions only). */
  cardWarnings?: CardWarning[];
  onOpenAccounts?: () => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
}) {
  const common = useCommonStyles();
  const styles = useStyles();
  const { colors, sizing } = useTheme();
  const [filter, setFilter] = useState<Filter>("all");
  const [totalHelp, setTotalHelp] = useState(false);
  const foreign = subscriptions.some((item) => isCounted(item) && item.currency !== "VND");
  const costs = fixedCosts(subscriptions, rates);
  const mine = myFixedCosts(subscriptions, members, rates);
  const shared = members.some((member) => subscriptions.some((item) => item.uid === member.subscriptionUid));
  const sorted = useMemo(() => sortSubscriptions(subscriptions), [subscriptions]);
  const due = sorted.filter((item) => isDue(item, today));
  // Only the statuses there are, so no chip leads to an empty list.
  const filters: Filter[] = ["all", ...SUBSCRIPTION_STATUSES.filter((status) => subscriptions.some((item) => item.status === status))];
  const shown = filter === "all" ? sorted : sorted.filter((item) => item.status === filter);

  return (
    <View style={common.content}>
      <ScreenHeader
        title={t("Subscriptions")}
        subtitle={t("Recurring payments and trials")}
        onBack={onBack}
        right={subscriptions.length > 0 ? <IconButton icon="add" size={18} bordered label={t("New subscription")} onPress={onAdd} /> : undefined}
      />
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange}>
        {subscriptions.length === 0 ? (
          <Card>
            <EmptyState variant="planning" title={t("No subscriptions yet")} text={t("Add Netflix, Spotify, iCloud... to see what they cost each month and when each one renews.")}>
              <PrimaryButton icon="add" text={t("New subscription")} onPress={onAdd} />
            </EmptyState>
          </Card>
        ) : (
          <>
            <Card>
              <View style={styles.labelLine}>
                <Text style={[common.label, common.flex]}>{shared ? t("Your fixed costs a month") : t("Fixed costs a month")}</Text>
                {foreign ? <HelpButton open={totalHelp} onPress={() => setTotalHelp((open) => !open)} label={t("How are plans in another currency counted?")} /> : null}
              </View>
              <Text style={styles.total} numberOfLines={1} adjustsFontSizeToFit>
                {formatVnd(shared ? mine.monthly : costs.monthly)}
              </Text>
              <Text style={common.rowMeta}>
                {shared
                  ? t("{{amount}} a year for you · all plans {{total}} a month", { amount: formatVnd(mine.yearly), total: formatVnd(costs.monthly) })
                  : t("{{amount}} a year · {{count}} in use", { amount: formatVnd(costs.yearly), count: costs.count })}
              </Text>
              <Text style={[common.hint, styles.cardHintText]}>
                {[
                  t("Plans in use and trials; a yearly plan counts as 1/12 a month."),
                  costs.unpriced ? t("{{count}} plans in another currency have no rate yet and are left out.", { count: costs.unpriced }) : ""
                ]
                  .filter(Boolean)
                  .join(" ")}
              </Text>
              {foreign && totalHelp ? (
                <View style={styles.cardHint}>
                  <HelpNote lines={[t("Foreign plans count at their last real charge.")]} />
                </View>
              ) : null}
            </Card>

            {/* One callout, however many renewals wait: it opens the first; trials ending show in their rows. */}
            {due.length > 0 ? (
              <SignalCard
                icon="repeat"
                color={colors.warning}
                title={due.length === 1 ? t("Renewal to check") : t("{{count}} renewals to check", { count: due.length })}
                text={dueQuestion(due[0], due[0].amount, today)}
                onPress={() => onSettle(due[0])}
                style={common.spaced}
              />
            ) : null}

            {cardWarnings.map((warning) => (
              <SignalCard
                key={`${warning.account.name}-${warning.reason}`}
                icon="card"
                color={warning.reason === "soon" ? colors.warning : colors.danger}
                title={cardWarningTitle(warning)}
                text={cardWarningPlans(warning)}
                onPress={onOpenAccounts}
                style={common.spaced}
              />
            ))}

            <SectionHeader title={t("All subscriptions")} subtitle={t("{{count}} subscriptions", { count: subscriptions.length })} />
            {filters.length > 2 ? <ChipScroller options={filters} value={filter} onChange={setFilter} label={(item) => (item === "all" ? t("All") : statusLabel(item))} /> : null}
            <Card style={[common.rowsCard, filters.length > 2 && common.spaced]}>
              {shown.map((item, index) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={[item.name, priceText(item), statusLabel(item.status), isBill(item) ? billLineText(item, today) : renewalText(renewalInfo(item, today), today)].join(", ")}
                  style={({ pressed }) => [common.rowsCardRow, styles.row, index < shown.length - 1 && common.rowDivider, pressed && styles.pressed]}
                  onPress={() => onOpen(item)}
                >
                  <SubscriptionIcon plan={item} size={sizing.iconButton} />
                  <View style={common.flex}>
                    <Text style={common.rowTitle} numberOfLines={2}>
                      {item.name}
                    </Text>
                    <Text style={common.rowMeta} numberOfLines={2}>
                      {[priceText(item), vndEstimate(item, rates, true)].filter(Boolean).join(" ")}
                    </Text>
                    <RenewalLine item={item} today={today} />
                  </View>
                  <StatusPill subscription={item} />
                </Pressable>
              ))}
            </Card>
          </>
        )}
      </ScrollScreen>
    </View>
  );
}

/**
 * The row's next date. A renewal or trial end today or tomorrow is a warning-tinted tag, one
 * within a week has a clock and the warning colour, a renewal waiting for an answer keeps its
 * repeat icon; anything later stays quiet, so only the near ones stand out.
 */
function RenewalLine({ item, today }: { item: Subscription; today: string }) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors } = useTheme();
  const info = renewalInfo(item, today);
  // A bill: due today or overdue stands out until it is paid; its words are about paying, not renewing.
  const bill = isBill(item) && item.status === "active";
  const urgency = bill && isDue(item, today) ? "now" : renewalUrgency(info);
  const text = bill ? billLineText(item, today) : renewalText(info, today);
  if (urgency) {
    return (
      <View style={[styles.renewalLine, urgency === "now" && [styles.renewalNow, { backgroundColor: colors.warningSoft }]]}>
        <Icon name="clock" size={14} color={colors.warning} />
        <Text style={[common.rowMeta, styles.renewalText, { color: colors.warning }, urgency === "now" && styles.renewalNowText]} numberOfLines={2}>
          {text}
        </Text>
      </View>
    );
  }
  // Waiting for an answer: the tone is on the icon, the text stays as quiet as the rest.
  return (
    <View style={styles.renewalLine}>
      {isDue(item, today) ? <Icon name="repeat" size={14} color={colors.warning} /> : null}
      <Text style={[common.rowMeta, styles.renewalText]} numberOfLines={2}>
        {text}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((t) => {
  const { space, radius, colors: c, typography: type } = t;
  return {
    cardHint: { marginTop: space.xs },
    // The same under a common.hint, keeping its room for Vietnamese marks.
    cardHintText: { ...markMargins(type.size.label, HINT_LINE, { top: space.xs }) },
    // The card's label with a "?" at its end.
    labelLine: { flexDirection: "row", alignItems: "center", gap: space.sm },
    renewalLine: { flexDirection: "row", alignItems: "center", gap: space.xs, marginTop: 2 },
    renewalText: { flexShrink: 1, ...markMargins(type.size.label, Math.round(type.size.label * 1.35), { top: 0 }) },
    // Today or tomorrow: a small tag around the line.
    renewalNow: { alignSelf: "flex-start", marginTop: space.xs, paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.round },
    renewalNowText: { fontFamily: type.fontFamily.bold },
    total: { color: c.text, fontSize: type.size.display, fontFamily: type.fontFamily.extraBold, includeFontPadding: false, marginVertical: space.xs },
    row: { flexDirection: "row", alignItems: "flex-start", gap: space.md },
    pressed: { opacity: PRESSED_OPACITY }
  };
});
