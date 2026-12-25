import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  convertCurrencyToVnd,
  excludeCurrencyFromReports,
  ForeignCurrencyGroup,
  getLegacyReviewState,
  keepAsIncomeOrExpense,
  LegacyDebtReview,
  LegacyReviewState,
  pairAsTransfer,
  resolveLegacyDebt,
  resolveLegacyDebts,
  keepLegacyDebtsAsBefore,
  resolveRecurringDuplicate
} from "../../../data/db";
import { ConfirmDialogState } from "../../../application/confirmDialog";
import { fetchedAtText, FetchedRates, rateOrigin } from "../../../domain/exchangeRates";
import type { Rates } from "../../../domain/subscriptions";
import {
  Card,
  categoryLeading,
  Checkbox,
  EmptyState,
  Field,
  Icon,
  ListCard,
  Pill,
  PrimaryButton,
  ProgressBar,
  ScreenHeader,
  ScrollScreen,
  SecondaryButton,
  SectionHeader,
  SelectButton,
  SelectionMark,
  SignalCard,
  TransactionListItem,
  useCommonStyles
} from "../../../shared/components";
import { formatNumber, formatVnd } from "../../../shared/format";
import { formatMoneyInput, parseMoneyInput } from "../../../shared/moneyInput";
import type { IconName } from "../../../shared/icons/Icon";
import { makeStyles, softTint, useTheme } from "../../../theme";
import { categoryLabel, sortCategoriesByLabel } from "../../../domain/category";
import { useRecentCategories } from "../components/useRecentCategories";
import { t } from "../../../i18n";

type LegacyReviewScreenProps = {
  /** Category choices for debts that turn out to be "pay later". */
  categories: string[];
  onBack: () => void;
  /** Called after any change so the rest of the app reloads its numbers. */
  onChanged: () => Promise<void>;
  notify: (message: string) => void;
  requestConfirmation: (dialog: ConfirmDialogState) => void;
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
  /** Rates the user typed and the fetched ones: a currency's rate is suggested, never applied without Convert. */
  ownRates?: Rates;
  fetchedRates?: FetchedRates | null;
};

/**
 * Old data the app does not fix on its own: the user decides each item here.
 * Every change goes through Undo, and nothing is ever hard deleted.
 */
export function LegacyReviewScreen({
  categories,
  onBack,
  onChanged,
  notify,
  requestConfirmation,
  scrollOffset,
  onScrollOffsetChange,
  ownRates = {},
  fetchedRates = null
}: LegacyReviewScreenProps) {
  const common = useCommonStyles();
  const { colors, space, sizing } = useTheme();
  const insets = useSafeAreaInsets();
  const s = useReviewStyles();
  const [state, setState] = useState<LegacyReviewState | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setState(await getLegacyReviewState());
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Cannot load review items"));
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (work: () => Promise<void>, message: string) => {
    setBusy(true);
    try {
      await work();
      await Promise.all([load(), onChanged()]);
      notify(message);
    } catch (error) {
      notify(error instanceof Error ? error.message : t("Change failed"));
    } finally {
      setBusy(false);
    }
  };

  // The list comes sorted (still owed first); split it so each group gets its own header.
  const stillOwed = state?.legacyDebts.filter((review) => !review.fullyPaid) ?? [];
  const fullyPaid = state?.legacyDebts.filter((review) => review.fullyPaid) ?? [];
  const renderDebtCard = (review: LegacyDebtReview) => (
    <LegacyDebtCard
      key={review.itemId}
      review={review}
      categories={categories}
      busy={busy}
      onAnswer={(answer, category, addPaymentIds) =>
        act(
          () => resolveLegacyDebt(review.itemId, answer, { category, addPaymentIds }),
          answer === "cash" ? t("Kept: money went through your account.") : t("Now pay later: payments count as {{category}}.", { category: categoryLabel(category) })
        )
      }
    />
  );

  return (
    <View style={common.content}>
      <ScreenHeader title={t("Review old data")} subtitle={t("Things only you can decide")} onBack={onBack} />
      <ScrollScreen
        scrollOffset={scrollOffset}
        onScrollOffsetChange={onScrollOffsetChange}
        // Cards here end in buttons: keep the last ones well clear of the floating tab bar and add button.
        contentStyle={{ paddingBottom: space.pageBottom + sizing.tabBase + insets.bottom }}
      >
        {state && state.total === 0 ? (
          <Card>
            <EmptyState variant="generic" title={t("All clear")} text={t("Nothing in your old data needs a decision.")} />
          </Card>
        ) : null}

        {state && state.legacyDebts.length > 0 ? (
          <>
            <SectionHeader
              title={t("Old debts")}
              subtitle={t("Older versions treated every debt as money that went through your account on the day it was made. Tell us which ones really did.")}
              first
            />
            {/* The obvious first choice: answer nothing, change nothing. */}
            <KeepAsBeforeCard
              reviews={state.legacyDebts}
              busy={busy}
              onKeep={() => {
                const reviews = state.legacyDebts;
                const total = reviews.reduce((sum, item) => sum + item.debt.principal, 0);
                // Debts whose marked repayments count as spending again (see keepAsBeforeAnswer).
                const spending = reviews.filter((item) => item.keepAsBefore === "deferred");
                const spendingTotal = spending.reduce((sum, item) => sum + item.ledgerPaymentTotal, 0);
                requestConfirmation({
                  title: t("Keep all {{count}} old debts as before?", { count: reviews.length }),
                  message: [
                    t("Keep all {{count}} old debts ({{total}}) counted the way the old version counted them?", { count: reviews.length, total: formatVnd(total) }),
                    spending.length > 0
                      ? t(
                          "{{count}} debts you owed have repayments you marked as transactions ({{total}}). Those repayments count as spending again, as in the old version, and the opening rows of these debts go to Trash.",
                          { count: spending.length, total: formatVnd(spendingTotal) }
                        )
                      : "",
                    t("The other debts stay as they are. Payments you didn't mark as transactions stay out of the ledger, so spending you recorded yourself is not counted twice."),
                    t("Undo brings these questions back.")
                  ]
                    .filter(Boolean)
                    .join(" "),
                  confirmText: t("Keep as before"),
                  cancelText: t("Cancel"),
                  confirmIcon: "check-done",
                  onConfirm: () =>
                    act(async () => {
                      await keepLegacyDebtsAsBefore(reviews.map((item) => item.itemId));
                    }, t("Kept {{count}} old debts as before.", { count: reviews.length }))
                });
              }}
            />
            {stillOwed.length > 0 ? (
              <>
                <GroupHeader icon="pulse" color={colors.warning} title={t("Still owed")} count={stillOwed.length} />
                {stillOwed.map(renderDebtCard)}
              </>
            ) : null}
            {fullyPaid.length > 0 ? (
              <>
                <GroupHeader icon="check-circle" color={colors.income} title={t("Fully paid")} count={fullyPaid.length} />
                {/* One answer for the whole group sits at its top. */}
                <BatchAnswerCard
                  reviews={fullyPaid}
                  categories={categories}
                  busy={busy}
                  onApply={(answer, category, addLegacyPayments, reviews) => {
                    const total = reviews.reduce((sum, item) => sum + item.debt.principal, 0);
                    const payments = reviews.flatMap((item) => item.legacyPayments);
                    const paymentTotal = payments.reduce((sum, payment) => sum + payment.amount, 0);
                    requestConfirmation({
                      title: t("Answer {{count}} old debts?", { count: reviews.length }),
                      message: [
                        answer === "deferred"
                          ? t("{{count}} fully paid debts ({{total}}) become pay later in {{category}}. Their opening rows go to Trash.", {
                              count: reviews.length,
                              total: formatVnd(total),
                              category: categoryLabel(category)
                            })
                          : t("{{count}} fully paid debts ({{total}}) stay as money that went through your account; their opening rows stay as debt money.", {
                              count: reviews.length,
                              total: formatVnd(total)
                            }),
                        payments.length === 0
                          ? ""
                          : addLegacyPayments
                            ? answer === "deferred"
                              ? t("{{count}} old payments ({{total}}) are added to the ledger as expense (debts you owed) or income (debts owed to you).", {
                                  count: payments.length,
                                  total: formatVnd(paymentTotal)
                                })
                              : t("{{count}} old payments ({{total}}) are added to the ledger as debt repayments.", { count: payments.length, total: formatVnd(paymentTotal) })
                            : t("{{count}} old payments ({{total}}) stay out of the ledger.", { count: payments.length, total: formatVnd(paymentTotal) }),
                        t("One Undo puts all of them back.")
                      ]
                        .filter(Boolean)
                        .join(" "),
                      confirmText: t("Apply to {{count}}", { count: reviews.length }),
                      confirmIcon: "check",
                      onConfirm: () =>
                        act(
                          async () => {
                            await resolveLegacyDebts(
                              reviews.map((item) => item.itemId),
                              answer,
                              { category: answer === "deferred" ? category : undefined, addLegacyPayments }
                            );
                          },
                          t("Answered {{count}} old debts.", { count: reviews.length })
                        )
                    });
                  }}
                />
                {fullyPaid.map(renderDebtCard)}
              </>
            ) : null}
          </>
        ) : null}

        {state && state.recurringDuplicates.length > 0 ? (
          <>
            <SectionHeader
              title={t("Repeated twice")}
              subtitle={t("An older version added these repeating rows twice. You edited one copy, so the app kept both.")}
              first={state.legacyDebts.length === 0}
            />
            {state.recurringDuplicates.map((review) => (
              <ListCard key={review.itemId} style={common.spaced}>
                {review.rows.map((row, index) => (
                  <View key={row.id}>
                    <TransactionListItem tx={row} onPress={() => undefined} last={index === review.rows.length - 1} />
                    <View style={s.actionRow}>
                      <SecondaryButton
                        icon="trash"
                        text={t("Move this copy to Trash")}
                        disabled={busy}
                        onPress={() => act(() => resolveRecurringDuplicate(review.itemId, row.id), t("Copy moved to Trash."))}
                      />
                    </View>
                  </View>
                ))}
                <View style={s.actionRow}>
                  <SecondaryButton
                    icon="check"
                    text={t("Keep both")}
                    disabled={busy}
                    onPress={() => act(() => resolveRecurringDuplicate(review.itemId, null), t("Both rows kept."))}
                  />
                </View>
              </ListCard>
            ))}
          </>
        ) : null}

        {state && state.transferSuggestions.length > 0 ? (
          <>
            <SectionHeader
              title={t("Possible transfers")}
              subtitle={t("Same amount, out of one account and into another within a day. A transfer is not income or expense.")}
              first={state.legacyDebts.length === 0 && state.recurringDuplicates.length === 0}
            />
            {state.transferSuggestions.map((pair) => (
              <ListCard key={`${pair.out.id}-${pair.into.id}`} style={common.spaced}>
                <TransactionListItem tx={pair.out} onPress={() => undefined} />
                <TransactionListItem tx={pair.into} onPress={() => undefined} last />
                <View style={[s.actionRow, common.buttonRow]}>
                  <View style={common.flex}>
                    <SecondaryButton
                      icon="close"
                      text={t("Keep as is")}
                      disabled={busy}
                      onPress={() => act(() => keepAsIncomeOrExpense([pair.out.id, pair.into.id]), t("Kept as income / expense."))}
                    />
                  </View>
                  <View style={common.flex}>
                    <PrimaryButton
                      icon="swap"
                      text={t("Pair as transfer")}
                      disabled={busy}
                      onPress={() => act(() => pairAsTransfer(pair.out.id, pair.into.id), t("Paired as one transfer."))}
                    />
                  </View>
                </View>
              </ListCard>
            ))}
          </>
        ) : null}

        {state && state.unpairedTransfers.length > 0 ? (
          <>
            <SectionHeader
              title={t("Transfers with no other side")}
              subtitle={t("Marked transfer, so reports still count them as income. No matching money-out row was found.")}
              first={state.legacyDebts.length === 0 && state.recurringDuplicates.length === 0 && state.transferSuggestions.length === 0}
            />
            <ListCard>
              {state.unpairedTransfers.map((row, index) => (
                <TransactionListItem key={row.id} tx={row} onPress={() => undefined} last={index === state.unpairedTransfers.length - 1} />
              ))}
            </ListCard>
            <View style={[common.buttonStack, common.spaced]}>
              <SecondaryButton
                icon="check"
                text={t("Keep all {{count}} as income", { count: state.unpairedTransfers.length })}
                disabled={busy}
                onPress={() => act(() => keepAsIncomeOrExpense(state.unpairedTransfers.map((row) => row.id)), t("Kept as income."))}
              />
            </View>
          </>
        ) : null}

        {state && state.foreignCurrencies.length > 0 ? (
          <>
            <SectionHeader title={t("Other currencies")} subtitle={t("IOMoney now uses VND only. Convert these rows, or keep them out of reports.")} />
            {state.foreignCurrencies.map((group) => (
              <CurrencyCard
                key={group.currency}
                group={group}
                busy={busy}
                suggested={rateOrigin(group.currency, ownRates, fetchedRates)}
                onConvert={(rate) => act(() => convertCurrencyToVnd(group.currency, rate), t("{{currency}} rows converted to VND.", { currency: group.currency }))}
                onExclude={() => act(() => excludeCurrencyFromReports(group.currency), t("{{currency}} rows left out of reports.", { currency: group.currency }))}
              />
            ))}
          </>
        ) : null}

        {state && state.total > 0 ? (
          <SignalCard
            icon="info"
            color={colors.accent}
            title={t("Nothing is lost")}
            text={t("Every change here can be undone from Undo, and rows only ever go to Trash.")}
            style={common.spacedLarge}
          />
        ) : null}
      </ScrollScreen>
    </View>
  );
}

type Answer = "cash" | "deferred";

/** Small header above each group of old debt cards. */
function GroupHeader({ icon, color, title, count }: { icon: IconName; color: string; title: string; count: number }) {
  const s = useReviewStyles();
  const theme = useTheme();
  return (
    <View style={s.groupHeader}>
      <View style={[s.groupIcon, { backgroundColor: softTint(theme, color) }]}>
        <Icon name={icon} size={16} color={color} />
      </View>
      <Text style={s.groupTitle} numberOfLines={1}>
        {title}
      </Text>
      <Pill text={t("{{count}} debts", { count })} color={color} background={softTint(theme, color)} />
    </View>
  );
}

/** Status badge: "Fully paid" or "Still owed X". */
function StatusBadge({ review }: { review: LegacyDebtReview }) {
  const theme = useTheme();
  const color = review.fullyPaid ? theme.colors.income : theme.colors.warning;
  return (
    <Pill
      icon={review.fullyPaid ? "check-circle" : "pulse"}
      text={review.fullyPaid ? t("Fully paid") : t("Still owed {{amount}}", { amount: formatVnd(review.remaining) })}
      color={color}
      background={softTint(theme, color)}
    />
  );
}

/** What each answer means for this debt, in the user's own terms. */
function answerOptions(theyOwe: boolean, name: string): Record<Answer, { icon: IconName; title: string; text: string }> {
  return theyOwe
    ? {
        cash: {
          icon: "cash",
          title: t("I gave {{name}} money", { name }),
          text: t("A loan in cash or by transfer, or you paid for them. What they pay back is a debt repayment, not income.")
        },
        deferred: {
          icon: "receipt",
          title: t("{{name}} owes me for goods or work", { name }),
          text: t("No money left your accounts that day. What they pay you counts as income.")
        }
      }
    : {
        cash: {
          icon: "cash",
          title: t("{{name}} gave me money", { name }),
          text: t("You got cash or a transfer. What you pay back is a debt repayment, not spending.")
        },
        deferred: {
          icon: "restaurant",
          title: t("{{name}} paid for something for me", { name }),
          text: t("Like a meal they covered. No money came to you that day; what you pay back counts as spending.")
        }
      };
}

/** A full-width answer: icon, a title that names what happened, one line on what it does. */
function AnswerOption({
  icon,
  title,
  text,
  selected,
  radio,
  disabled,
  onPress
}: {
  icon: IconName;
  title: string;
  text: string;
  selected?: boolean;
  /** One of a pick-one set: shows a radio mark instead of the "go on" chevron. */
  radio?: boolean;
  disabled?: boolean;
  onPress?: () => void;
}) {
  const s = useReviewStyles();
  const theme = useTheme();
  const { colors } = theme;
  return (
    <Pressable
      accessibilityRole={radio ? "radio" : onPress ? "button" : undefined}
      accessibilityState={{ selected, disabled }}
      disabled={disabled || !onPress}
      onPress={onPress}
      style={({ pressed }) => [s.option, selected && s.optionSelected, disabled && s.disabled, pressed && { opacity: 0.8 }]}
    >
      <View style={[s.optionIcon, { backgroundColor: selected ? colors.accent : softTint(theme, colors.accent) }]}>
        <Icon name={icon} size={18} color={selected ? colors.onAccent : colors.accent} />
      </View>
      <View style={s.optionBody}>
        <Text style={s.optionTitle}>{title}</Text>
        <Text style={s.optionText}>{text}</Text>
      </View>
      {radio ? <SelectionMark selected={!!selected} /> : onPress && !selected ? <Icon name="chevron-right" size={18} color={colors.muted} /> : null}
    </Pressable>
  );
}

/** Tick row whose text wraps freely, with the box kept on the first line. */
function TickRow({ checked, title, lines, onPress }: { checked: boolean; title: string; lines: string[]; onPress: () => void }) {
  const s = useReviewStyles();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} style={({ pressed }) => [s.tickRow, pressed && { opacity: 0.75 }]} onPress={onPress}>
      <Checkbox checked={checked} />
      <View style={s.tickBody}>
        <Text style={s.tickTitle}>{title}</Text>
        {lines.map((line) => (
          <Text key={line} style={s.tickLine}>
            {line}
          </Text>
        ))}
      </View>
    </Pressable>
  );
}

/** "What will happen" box: one line per effect, so long Vietnamese text reads as a list. */
function EffectList({ lines }: { lines: string[] }) {
  const s = useReviewStyles();
  const { colors } = useTheme();
  if (lines.length === 0) return null;
  return (
    <View style={s.effects}>
      <View style={s.effectsHeader}>
        <Icon name="info" size={15} color={colors.accent} />
        <Text style={s.effectsTitle}>{t("What will happen")}</Text>
      </View>
      {lines.map((line) => (
        <View key={line} style={s.effectRow}>
          <View style={s.effectDot} />
          <Text style={s.effectText}>{line}</Text>
        </View>
      ))}
    </View>
  );
}

function LegacyDebtCard({
  review,
  categories,
  busy,
  onAnswer
}: {
  review: LegacyDebtReview;
  categories: string[];
  busy: boolean;
  /** category only for "deferred"; addPaymentIds: legacy payments to put into the ledger. */
  onAnswer: (answer: Answer, category: string | undefined, addPaymentIds: number[]) => void;
}) {
  const common = useCommonStyles();
  const s = useReviewStyles();
  const { colors } = useTheme();
  const { debt, legacyPayments } = review;
  const [choosing, setChoosing] = useState<Answer | null>(null);
  const [category, setCategory] = useState(categories[0] ?? "Other");
  // Every old payment is ticked by default; untick one that was already recorded by hand.
  const [unticked, setUnticked] = useState<Set<number>>(new Set());
  const theyOwe = debt.direction === "they_owe_me";
  const recentCategories = useRecentCategories(choosing === "deferred", categories, theyOwe ? "income" : "expense");
  const options = answerOptions(theyOwe, debt.counterpartyName);
  const ticked = legacyPayments.filter((payment) => !unticked.has(payment.id));
  const toggle = (id: number) =>
    setUnticked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const answerCash = () => {
    if (legacyPayments.length === 0) onAnswer("cash", undefined, []);
    else setChoosing("cash");
  };
  const paidRatio = debt.principal > 0 ? debt.paidAmount / debt.principal : 0;
  return (
    <Card style={common.spaced}>
      <View style={s.cardTop}>
        <StatusBadge review={review} />
        <Text style={s.date}>{debt.date}</Text>
      </View>
      <View>
        <View style={s.titleRow}>
          <Text style={[common.rowTitle, common.flex]}>
            {theyOwe ? t("{{name}} owes you", { name: debt.counterpartyName }) : t("You owe {{name}}", { name: debt.counterpartyName })}
          </Text>
          <Text style={[theyOwe ? common.amountDebtReceivable : common.amountDebtPayable, s.principal]}>{formatVnd(debt.principal)}</Text>
        </View>
        {debt.note ? <Text style={common.rowMeta}>{debt.note}</Text> : null}
        <ProgressBar ratio={paidRatio} color={review.fullyPaid ? colors.income : colors.warning} />
        <Text style={common.rowMeta}>{t("paid {{amount}}", { amount: formatVnd(debt.paidAmount) })}</Text>
      </View>

      {legacyPayments.length > 0 && !choosing ? (
        <View style={s.payments}>
          <Text style={common.label}>{t("{{count}} old payments not in the ledger", { count: legacyPayments.length })}</Text>
          {legacyPayments.map((payment) => (
            <View key={payment.id} style={s.paymentRow}>
              <Text style={s.paymentMeta}>
                {payment.date}
                {payment.account ? ` · ${payment.account}` : ""}
              </Text>
              <Text style={[common.amountNeutral, s.paymentAmount]}>{formatVnd(payment.amount)}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {choosing ? (
        <>
          <AnswerOption {...options[choosing]} selected />
          {choosing === "deferred" ? (
            <SelectButton
              title={theyOwe ? t("What was it for? (category of the money you get back)") : t("What did you spend it on? (category of the payments)")}
              options={categories.length > 0 ? sortCategoriesByLabel(categories) : ["Other"]}
              value={category}
              onChange={setCategory}
              label={categoryLabel}
              leading={categoryLeading}
              recent={recentCategories}
              searchable
            />
          ) : null}
          {legacyPayments.length > 0 ? (
            <View>
              <Text style={common.label}>{t("Old payments to add to the ledger")}</Text>
              {legacyPayments.map((payment) => {
                const checked = !unticked.has(payment.id);
                return (
                  <TickRow
                    key={payment.id}
                    checked={checked}
                    title={formatVnd(payment.amount)}
                    lines={[
                      payment.account ? `${payment.date} · ${payment.account}` : payment.date,
                      checked ? paymentEffect(choosing, theyOwe, category) : t("Left out of the ledger")
                    ]}
                    onPress={() => toggle(payment.id)}
                  />
                );
              })}
            </View>
          ) : null}
          <EffectList lines={answerEffects(review, choosing, category, ticked.length, legacyPayments.length - ticked.length)} />
          <View style={common.buttonRow}>
            <View style={common.flex}>
              <SecondaryButton icon="chevron-left" text={t("Back")} disabled={busy} onPress={() => setChoosing(null)} />
            </View>
            <View style={common.flex}>
              <PrimaryButton
                icon="check"
                text={t("Save answer")}
                disabled={busy}
                onPress={() =>
                  onAnswer(
                    choosing,
                    choosing === "deferred" ? category : undefined,
                    ticked.map((payment) => payment.id)
                  )
                }
              />
            </View>
          </View>
        </>
      ) : (
        <View style={s.question}>
          <Text style={s.questionText}>{t("How did this debt start?")}</Text>
          <AnswerOption {...options.cash} disabled={busy} onPress={answerCash} />
          <AnswerOption {...options.deferred} disabled={busy} onPress={() => setChoosing("deferred")} />
        </View>
      )}
    </Card>
  );
}

/** What a ticked old payment turns into. */
function paymentEffect(answer: Answer, theyOwe: boolean, storedCategory: string) {
  const category = categoryLabel(storedCategory);
  if (answer === "cash") return t("Added as a debt repayment");
  return theyOwe ? t("Added as {{category}} income", { category }) : t("Added as {{category}} expense", { category });
}

/** Says exactly what the answer does to this debt's rows, ticked and unticked payments included. */
function answerEffects(review: LegacyDebtReview, answer: Answer, storedCategory: string, tickedCount: number, untickedCount: number) {
  const category = categoryLabel(storedCategory);
  const { debt } = review;
  const theyOwe = debt.direction === "they_owe_me";
  const opening = { amount: formatVnd(debt.principal), date: debt.date, category };
  const parts: string[] = [];
  if (answer === "deferred") {
    parts.push(t("The opening debt row ({{amount}} on {{date}}) goes to Trash: no money went through your account that day.", opening));
    if (review.ledgerPaymentCount > 0) {
      parts.push(
        theyOwe
          ? t("{{count}} payments already in the ledger become income in {{category}} on their own dates.", { count: review.ledgerPaymentCount, category })
          : t("{{count}} payments already in the ledger become expense in {{category}} on their own dates.", { count: review.ledgerPaymentCount, category })
      );
    }
    if (tickedCount > 0) {
      parts.push(
        theyOwe
          ? t("Ticked old payments are added as income in {{category}} on their dates and accounts.", { category })
          : t("Ticked old payments are added as expense in {{category}} on their dates and accounts.", { category })
      );
    }
    if (untickedCount > 0) {
      parts.push(
        theyOwe
          ? t("Unticked old payments stay out of the ledger: the debt still counts them as paid, but no income is recorded for them. Untick only what you already recorded by hand.")
          : t("Unticked old payments stay out of the ledger: the debt still counts them as paid, but no expense is recorded for them. Untick only what you already recorded by hand.")
      );
    }
  } else {
    parts.push(t("The debt stays as it is: the opening row ({{amount}} on {{date}}) stays in the ledger as debt money.", opening));
    if (tickedCount > 0) parts.push(t("Ticked old payments are added as debt repayments on their dates and accounts. Not income or expense."));
    if (untickedCount > 0) parts.push(t("Unticked old payments stay out of the ledger, so your account balances do not include them."));
  }
  return parts;
}

/** One answer for every fully paid old debt (they often all get the same answer). */
/** One tap for users who do not want to answer card by card: everything stays as it was. */
function KeepAsBeforeCard({ reviews, busy, onKeep }: { reviews: LegacyDebtReview[]; busy: boolean; onKeep: () => void }) {
  const common = useCommonStyles();
  const s = useReviewStyles();
  const total = reviews.reduce((sum, item) => sum + item.debt.principal, 0);
  return (
    <Card style={[common.spaced, s.batchCard]}>
      <View>
        <Text style={common.rowTitle}>{t("Keep everything as before")}</Text>
        <Text style={common.rowMeta}>{t("{{count}} old debts, {{total}} in total.", { count: reviews.length, total: formatVnd(total) })}</Text>
      </View>
      <Text style={common.hint}>
        {t("Not sure? Keep your numbers as the old version counted them: repayments you marked as transactions count as spending again, payments you didn't mark stay out. You can still add a single old payment to the ledger later from the Debts tab, or use Undo to get these questions back.")}
      </Text>
      <PrimaryButton icon="check-done" text={t("Keep as before")} disabled={busy} onPress={onKeep} />
      <Text style={common.hint}>{t("Or answer each debt below.")}</Text>
    </Card>
  );
}

function BatchAnswerCard({
  reviews,
  categories,
  busy,
  onApply
}: {
  reviews: LegacyDebtReview[];
  categories: string[];
  busy: boolean;
  onApply: (answer: Answer, category: string, addLegacyPayments: boolean, reviews: LegacyDebtReview[]) => void;
}) {
  const common = useCommonStyles();
  const s = useReviewStyles();
  const [answer, setAnswer] = useState<Answer>("deferred");
  const [category, setCategory] = useState(categories[0] ?? "Other");
  const [addLegacyPayments, setAddLegacyPayments] = useState(true);
  // Debts of both directions may be in the batch: recent ones from both sides.
  const recentCategories = useRecentCategories(answer === "deferred" && reviews.length >= 2, categories);
  if (reviews.length < 2) return null;
  const total = reviews.reduce((sum, item) => sum + item.debt.principal, 0);
  const paymentCount = reviews.reduce((sum, item) => sum + item.legacyPayments.length, 0);
  return (
    <Card style={[common.spaced, s.batchCard]}>
      <View>
        <Text style={common.rowTitle}>{t("Answer all fully paid debts at once")}</Text>
        <Text style={common.rowMeta}>{t("{{count}} fully paid debts, {{total}} in total.", { count: reviews.length, total: formatVnd(total) })}</Text>
      </View>
      <View style={s.question}>
        <AnswerOption
          icon="restaurant"
          title={t("No money went through your account that day")}
          text={t("Someone paid for something, or goods and work on credit. Payments count as spending or income.")}
          selected={answer === "deferred"}
          radio
          onPress={() => setAnswer("deferred")}
        />
        <AnswerOption
          icon="cash"
          title={t("Money went through your account that day")}
          text={t("Cash or transfers lent or borrowed. Payments stay debt repayments, not spending or income.")}
          selected={answer === "cash"}
          radio
          onPress={() => setAnswer("cash")}
        />
      </View>
      {answer === "deferred" ? (
        <SelectButton title={t("Category for all of them")} options={categories.length > 0 ? sortCategoriesByLabel(categories) : ["Other"]} value={category} onChange={setCategory} label={categoryLabel} leading={categoryLeading} recent={recentCategories} searchable />
      ) : null}
      {paymentCount > 0 ? (
        <TickRow
          checked={addLegacyPayments}
          title={t("Add their {{count}} old payments to the ledger", { count: paymentCount })}
          lines={[
            answer === "deferred"
              ? t("As expense (debts you owed) or income (debts owed to you), on each payment's date and account.")
              : t("As debt repayments, on each payment's date and account.")
          ]}
          onPress={() => setAddLegacyPayments((value) => !value)}
        />
      ) : null}
      <PrimaryButton
        icon="check-done"
        text={t("Apply to {{count}}", { count: reviews.length })}
        disabled={busy}
        onPress={() => onApply(answer, category, addLegacyPayments, reviews)}
      />
    </Card>
  );
}

function CurrencyCard({
  group,
  busy,
  suggested,
  onConvert,
  onExclude
}: {
  group: ForeignCurrencyGroup;
  busy: boolean;
  /** A rate to start from (the user's own or the bank's); the user can change it before Convert. */
  suggested: ReturnType<typeof rateOrigin>;
  onConvert: (rate: number) => void;
  onExclude: () => void;
}) {
  const common = useCommonStyles();
  const s = useReviewStyles();
  const suggestedRate = suggested.kind === "none" ? 0 : suggested.rate;
  const [rateText, setRateText] = useState(suggestedRate > 0 ? formatMoneyInput(suggestedRate) : "");
  const rate = parseMoneyInput(rateText);
  // Says where the starting rate came from while it is still the one in the field.
  const fromText =
    suggestedRate > 0 && rate === suggestedRate
      ? suggested.kind === "auto"
        ? t("Suggested: Vietcombank sell rate · updated {{time}}", { time: fetchedAtText(suggested.fetchedAt) })
        : t("Suggested: your own rate")
      : "";
  return (
    <Card style={common.spaced}>
      <Text style={common.rowTitle}>
        {t("{{count}} rows in {{currency}}", { count: group.count, currency: group.currency })}
      </Text>
      <Text style={common.rowMeta}>
        {t("Total {{amount}}", { amount: `${formatNumber(group.total)} ${group.currency}` })}
        {rate > 0 ? ` = ${formatVnd(Math.round(group.total * rate))}` : ""}
      </Text>
      <Field
        label={t("VND for 1 {{currency}}", { currency: group.currency })}
        value={rateText}
        onChangeText={setRateText}
        keyboardType="decimal-pad"
        money
        decimals
        hint={[fromText, t("The original amount is added to each note.")].filter(Boolean).join(". ")}
      />
      <View style={[common.buttonRow, s.actionTop]}>
        <View style={common.flex}>
          <SecondaryButton icon="chart-pie" text={t("Leave out of reports")} disabled={busy} onPress={onExclude} />
        </View>
        <View style={common.flex}>
          <PrimaryButton icon="check" text={t("Convert")} disabled={busy || !(rate > 0)} onPress={() => onConvert(rate)} />
        </View>
      </View>
    </Card>
  );
}

const useReviewStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    actionRow: { paddingHorizontal: space.lg, paddingBottom: space.lg },
    actionTop: { marginTop: space.sm },
    disabled: { opacity: 0.45 },
    groupHeader: { flexDirection: "row", alignItems: "center", gap: space.sm, marginTop: space.lg },
    groupIcon: { width: 28, height: 28, borderRadius: radius.round, alignItems: "center", justifyContent: "center" },
    groupTitle: { flexShrink: 1, color: c.text, fontSize: type.size.bodyLarge, fontFamily: f.extraBold },
    cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm, flexWrap: "wrap" },
    date: { color: c.muted, fontSize: type.size.label, fontFamily: f.medium },
    titleRow: { flexDirection: "row", alignItems: "flex-start", gap: space.md },
    principal: { fontSize: type.size.bodyLarge },
    payments: { backgroundColor: c.surfaceSoft, borderRadius: radius.md, padding: space.md, gap: space.xs },
    paymentRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md },
    paymentMeta: { flex: 1, color: c.subtle, fontSize: type.size.label, fontFamily: f.medium },
    paymentAmount: { fontSize: type.size.label },
    question: { gap: space.sm },
    questionText: { color: c.text, fontSize: type.size.body, fontFamily: f.bold },
    option: {
      flexDirection: "row",
      alignItems: "center",
      gap: space.md,
      padding: space.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surfaceRaised
    },
    optionSelected: { borderColor: c.accent, backgroundColor: c.accentSoft },
    optionIcon: { width: 36, height: 36, borderRadius: radius.round, alignItems: "center", justifyContent: "center" },
    optionBody: { flex: 1, gap: 2 },
    optionTitle: { color: c.text, fontSize: type.size.body, fontFamily: f.bold },
    optionText: { color: c.muted, fontSize: type.size.label, fontFamily: f.regular, lineHeight: 17 },
    tickRow: { flexDirection: "row", alignItems: "flex-start", gap: space.md, paddingVertical: space.sm },
    tickBody: { flex: 1, gap: 2 },
    tickTitle: { color: c.text, fontSize: type.size.body, lineHeight: 24, fontFamily: f.bold },
    tickLine: { color: c.muted, fontSize: type.size.label, fontFamily: f.regular, lineHeight: 17 },
    effects: { backgroundColor: c.surfaceSoft, borderRadius: radius.md, padding: space.md, gap: space.xs },
    effectsHeader: { flexDirection: "row", alignItems: "center", gap: space.xs },
    effectsTitle: { color: c.text, fontSize: type.size.label, fontFamily: f.bold },
    effectRow: { flexDirection: "row", alignItems: "flex-start", gap: space.sm },
    effectDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: c.accent, marginTop: 6 },
    effectText: { flex: 1, color: c.subtle, fontSize: type.size.label, fontFamily: f.regular, lineHeight: 17 },
    batchCard: { borderColor: c.accent, borderWidth: 1 }
  };
});
