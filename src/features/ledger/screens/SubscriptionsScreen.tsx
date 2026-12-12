import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  fixedCosts,
  isDue,
  myFixedCosts,
  Rates,
  SubscriptionMember,
  renewalInfo,
  sortSubscriptions,
  Subscription,
  SUBSCRIPTION_STATUSES,
  SubscriptionStatus,
  trialEndingSoon
} from "../../../domain/subscriptions";
import { t } from "../../../i18n";
import {
  Card,
  CategoryIcon,
  ChipGroup,
  EmptyState,
  IconButton,
  PrimaryButton,
  ScreenHeader,
  ScrollScreen,
  SectionHeader,
  SignalCard,
  useCommonStyles
} from "../../../shared/components";
import { formatVnd } from "../../../shared/format";
import { PRESSED_OPACITY } from "../../../shared/ui/common";
import { makeStyles, useTheme } from "../../../theme";
import { StatusBadge } from "../components/SubscriptionSheets";
import { dueQuestion, priceText, renewalText, statusLabel, vndEstimate } from "../components/subscriptionText";

type Filter = "all" | SubscriptionStatus;

/** Size of the category icon at the start of a row. */
const ROW_ICON = 40;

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
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
}) {
  const common = useCommonStyles();
  const styles = useStyles();
  const { colors } = useTheme();
  const [filter, setFilter] = useState<Filter>("all");
  const costs = fixedCosts(subscriptions, rates);
  const mine = myFixedCosts(subscriptions, members, rates);
  const shared = members.some((member) => subscriptions.some((item) => item.uid === member.subscriptionUid));
  const sorted = useMemo(() => sortSubscriptions(subscriptions), [subscriptions]);
  const due = sorted.filter((item) => isDue(item, today));
  const trials = sorted.filter((item) => trialEndingSoon(item, today));
  // Only the statuses there are, so no chip leads to an empty list.
  const filters: Filter[] = ["all", ...SUBSCRIPTION_STATUSES.filter((status) => subscriptions.some((item) => item.status === status))];
  const shown = filter === "all" ? sorted : sorted.filter((item) => item.status === filter);

  return (
    <View style={common.content}>
      <ScreenHeader
        title={t("Subscriptions")}
        subtitle={t("What you pay again and again")}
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
              <Text style={common.label}>{shared ? t("Your fixed costs a month") : t("Fixed costs a month")}</Text>
              <Text style={styles.total} numberOfLines={1} adjustsFontSizeToFit>
                {formatVnd(shared ? mine.monthly : costs.monthly)}
              </Text>
              <Text style={common.rowMeta}>
                {shared
                  ? t("{{amount}} a year for you · all plans {{total}} a month", { amount: formatVnd(mine.yearly), total: formatVnd(costs.monthly) })
                  : t("{{amount}} a year · {{count}} in use", { amount: formatVnd(costs.yearly), count: costs.count })}
              </Text>
            </Card>
            <Text style={[common.hint, styles.lead]}>
              {[
                t("Plans in use and trials; a yearly plan counts as 1/12 a month."),
                costs.unpriced ? t("{{count}} plans in another currency have no rate yet and are left out.", { count: costs.unpriced }) : ""
              ]
                .filter(Boolean)
                .join(" ")}
            </Text>

            {due.map((item) => (
              <Pressable key={`due-${item.id}`} accessibilityRole="button" onPress={() => onSettle(item)} style={({ pressed }) => [common.spaced, pressed && styles.pressed]}>
                <SignalCard icon="repeat" color={colors.warning} title={t("Renewal to check")} text={dueQuestion(item, item.amount, today)} />
              </Pressable>
            ))}
            {trials.map((item) => (
              <Pressable key={`trial-${item.id}`} accessibilityRole="button" onPress={() => onOpen(item)} style={({ pressed }) => [common.spaced, pressed && styles.pressed]}>
                <SignalCard
                  icon="warning"
                  color={colors.expense}
                  title={t("{{name}} trial ends soon", { name: item.name })}
                  text={t("{{when}}. Stop renewing it before then if you do not want to pay {{amount}}.", { when: renewalText(renewalInfo(item, today)), amount: formatVnd(item.amount) })}
                />
              </Pressable>
            ))}

            <SectionHeader title={t("All subscriptions")} subtitle={t("{{count}} subscriptions", { count: subscriptions.length })} />
            {filters.length > 2 ? <ChipGroup options={filters} value={filter} onChange={setFilter} label={(item) => (item === "all" ? t("All") : statusLabel(item))} /> : null}
            <Card style={[common.rowsCard, filters.length > 2 && common.spaced]}>
              {shown.map((item, index) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={[item.name, priceText(item), statusLabel(item.status), renewalText(renewalInfo(item, today))].join(", ")}
                  style={({ pressed }) => [common.rowsCardRow, styles.row, index < shown.length - 1 && common.rowDivider, pressed && styles.pressed]}
                  onPress={() => onOpen(item)}
                >
                  <CategoryIcon category={item.category} size={ROW_ICON} />
                  <View style={common.flex}>
                    <Text style={common.rowTitle} numberOfLines={2}>
                      {item.name}
                    </Text>
                    <Text style={common.rowMeta} numberOfLines={2}>
                      {[priceText(item), vndEstimate(item, rates)].filter(Boolean).join(" ")}
                    </Text>
                    <Text style={[common.rowMeta, isDue(item, today) && { color: colors.warning }]} numberOfLines={2}>
                      {renewalText(renewalInfo(item, today))}
                    </Text>
                  </View>
                  <StatusBadge subscription={item} />
                </Pressable>
              ))}
            </Card>
          </>
        )}
      </ScrollScreen>
    </View>
  );
}

const useStyles = makeStyles((t) => {
  const { space, colors: c, typography: type } = t;
  return {
    lead: { marginTop: space.sm },
    total: { color: c.text, fontSize: type.size.display, fontFamily: type.fontFamily.extraBold, includeFontPadding: false, marginVertical: space.xs },
    row: { flexDirection: "row", alignItems: "flex-start", gap: space.md },
    pressed: { opacity: PRESSED_OPACITY }
  };
});
