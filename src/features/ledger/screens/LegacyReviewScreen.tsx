import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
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
  resolveRecurringDuplicate
} from "../../../data/db";
import { ConfirmDialogState } from "../../../application/confirmDialog";
import { DebtPayment } from "../../../domain/types";
import {
  Card,
  CheckboxRow,
  ChipGroup,
  EmptyState,
  Field,
  ListCard,
  PrimaryButton,
  ScreenHeader,
  ScrollScreen,
  SecondaryButton,
  SectionHeader,
  SelectButton,
  SignalCard,
  TransactionListItem,
  useCommonStyles
} from "../../../shared/components";
import { formatNumber, formatVnd } from "../../../shared/format";
import { parseMoneyInput } from "../../../shared/moneyInput";
import { makeStyles, useTheme } from "../../../theme";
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
};

/**
 * Old data the app does not fix on its own: the user decides each item here.
 * Every change goes through Undo, and nothing is ever hard deleted.
 */
export function LegacyReviewScreen({ categories, onBack, onChanged, notify, requestConfirmation, scrollOffset, onScrollOffsetChange }: LegacyReviewScreenProps) {
  const common = useCommonStyles();
  const s = useReviewStyles();
  const { colors } = useTheme();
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

  return (
    <View style={common.content}>
      <ScreenHeader title={t("Review old data")} subtitle={t("Things only you can decide")} onBack={onBack} />
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange}>
        {state && state.total === 0 ? (
          <Card>
            <EmptyState variant="generic" title={t("All clear")} text={t("Nothing in your old data needs a decision.")} />
          </Card>
        ) : null}

        {state && state.legacyDebts.length > 0 ? (
          <>
            <SectionHeader
              title={t("Old debts")}
              subtitle={t("Older versions treated every debt as money that moved on the day it was made. Tell us which ones really did.")}
              first
            />
            {state.legacyDebts.map((review, index) => (
              <View key={review.itemId}>
                {/* Fully paid cards come after the still-owed ones; the batch answer sits between. */}
                {review.fullyPaid && !state.legacyDebts[index - 1]?.fullyPaid ? (
                  <BatchAnswerCard
                    reviews={state.legacyDebts.filter((item) => item.fullyPaid)}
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
                                category
                              })
                            : t("{{count}} fully paid debts ({{total}}) stay as money that moved; their opening rows stay as debt money.", {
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
                ) : null}
                <LegacyDebtCard
                  review={review}
                  categories={categories}
                  busy={busy}
                  onAnswer={(answer, category, addPaymentIds) =>
                    act(
                      () => resolveLegacyDebt(review.itemId, answer, { category, addPaymentIds }),
                      answer === "cash" ? t("Kept: money moved.") : t("Now pay later: payments count as {{category}}.", { category })
                    )
                  }
                />
              </View>
            ))}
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
  onAnswer: (answer: "cash" | "deferred", category: string | undefined, addPaymentIds: number[]) => void;
}) {
  const common = useCommonStyles();
  const s = useReviewStyles();
  const { debt, legacyPayments } = review;
  const [choosing, setChoosing] = useState<"cash" | "deferred" | null>(null);
  const [category, setCategory] = useState(categories[0] ?? "Other");
  // Every old payment is ticked by default; untick one that was already recorded by hand.
  const [unticked, setUnticked] = useState<Set<number>>(new Set());
  const theyOwe = debt.direction === "they_owe_me";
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
  return (
    <Card style={common.spaced}>
      <Text style={common.rowTitle}>
        {theyOwe ? t("{{name}} owes you", { name: debt.counterpartyName }) : t("You owe {{name}}", { name: debt.counterpartyName })} {formatVnd(debt.principal)}
      </Text>
      <Text style={common.rowMeta}>
        {debt.date}
        {debt.note ? ` / ${debt.note}` : ""} / {t("paid {{amount}}", { amount: formatVnd(debt.paidAmount) })}
      </Text>
      <Text style={common.rowMeta}>{review.fullyPaid ? t("Fully paid") : t("Still owed {{amount}}", { amount: formatVnd(review.remaining) })}</Text>
      {legacyPayments.length > 0 && !choosing ? (
        <Text style={common.rowMeta}>
          {t("{{count}} old payments not in the ledger", { count: legacyPayments.length })}:{" "}
          {legacyPayments.map((payment) => `${formatVnd(payment.amount)} (${payment.date})`).join(", ")}
        </Text>
      ) : null}
      <Text style={[common.hint, s.actionTop]}>
        {theyOwe ? t("When you saved it, did you actually hand over the money?") : t("When you saved it, did you actually receive the money?")}
      </Text>
      {choosing ? (
        <>
          {choosing === "deferred" ? (
            <SelectButton
              title={theyOwe ? t("What was it for? (category of the money you get back)") : t("What did you spend it on? (category of the payments)")}
              options={categories.length > 0 ? categories : ["Other"]}
              value={category}
              onChange={setCategory}
            />
          ) : null}
          {legacyPayments.map((payment) => (
            <CheckboxRow
              key={payment.id}
              checked={!unticked.has(payment.id)}
              label={legacyPaymentLabel(payment, choosing, theyOwe, category)}
              onPress={() => toggle(payment.id)}
            />
          ))}
          <Text style={common.hint}>{answerHint(review, choosing, category, ticked.length, legacyPayments.length - ticked.length)}</Text>
          <View style={[common.buttonRow, s.actionTop]}>
            <View style={common.flex}>
              <SecondaryButton icon="close" text={t("Back")} disabled={busy} onPress={() => setChoosing(null)} />
            </View>
            <View style={common.flex}>
              <PrimaryButton
                icon="check"
                text={choosing === "deferred" ? t("Save: pay later") : t("Save: money moved")}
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
        <View style={[common.buttonRow, s.actionTop]}>
          <View style={common.flex}>
            <SecondaryButton icon="calendar" text={t("No, pay later")} disabled={busy} onPress={() => setChoosing("deferred")} />
          </View>
          <View style={common.flex}>
            <PrimaryButton icon="cash" text={t("Yes, money moved")} disabled={busy} onPress={answerCash} />
          </View>
        </View>
      )}
    </Card>
  );
}

function legacyPaymentLabel(payment: DebtPayment, answer: "cash" | "deferred", theyOwe: boolean, category: string) {
  const values = { amount: formatVnd(payment.amount), date: payment.date, category, account: payment.account };
  if (answer === "cash") return t("Add {{amount}} on {{date}} to {{account}} as debt repayment", values);
  return theyOwe ? t("Add {{amount}} on {{date}} as {{category}} income", values) : t("Add {{amount}} on {{date}} as {{category}} expense", values);
}

/** Says exactly what the answer does to this debt's rows, ticked and unticked payments included. */
function answerHint(review: LegacyDebtReview, answer: "cash" | "deferred", category: string, tickedCount: number, untickedCount: number) {
  const { debt } = review;
  const theyOwe = debt.direction === "they_owe_me";
  const opening = { amount: formatVnd(debt.principal), date: debt.date, category };
  const parts: string[] = [];
  if (answer === "deferred") {
    parts.push(t("The opening debt row ({{amount}} on {{date}}) goes to Trash: no money moved that day.", opening));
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
  return parts.join(" ");
}

/** One answer for every fully paid old debt (they often all get the same answer). */
function BatchAnswerCard({
  reviews,
  categories,
  busy,
  onApply
}: {
  reviews: LegacyDebtReview[];
  categories: string[];
  busy: boolean;
  onApply: (answer: "cash" | "deferred", category: string, addLegacyPayments: boolean, reviews: LegacyDebtReview[]) => void;
}) {
  const common = useCommonStyles();
  const s = useReviewStyles();
  const [answer, setAnswer] = useState<"cash" | "deferred">("deferred");
  const [category, setCategory] = useState(categories[0] ?? "Other");
  const [addLegacyPayments, setAddLegacyPayments] = useState(true);
  if (reviews.length < 2) return null;
  const total = reviews.reduce((sum, item) => sum + item.debt.principal, 0);
  const paymentCount = reviews.reduce((sum, item) => sum + item.legacyPayments.length, 0);
  return (
    <Card style={common.spaced}>
      <Text style={common.rowTitle}>{t("Answer all fully paid debts at once")}</Text>
      <Text style={common.rowMeta}>{t("{{count}} fully paid debts, {{total}} in total.", { count: reviews.length, total: formatVnd(total) })}</Text>
      <ChipGroup
        options={["deferred", "cash"] as ("cash" | "deferred")[]}
        value={answer}
        onChange={setAnswer}
        label={(option) => (option === "deferred" ? t("Pay later") : t("Money moved"))}
      />
      {answer === "deferred" ? (
        <SelectButton title={t("Category for all of them")} options={categories.length > 0 ? categories : ["Other"]} value={category} onChange={setCategory} />
      ) : null}
      {paymentCount > 0 ? (
        <CheckboxRow
          checked={addLegacyPayments}
          label={t("Add their {{count}} old payments to the ledger", { count: paymentCount })}
          hint={
            answer === "deferred"
              ? t("As expense (debts you owed) or income (debts owed to you), on each payment's date and account.")
              : t("As debt repayments, on each payment's date and account.")
          }
          onPress={() => setAddLegacyPayments((value) => !value)}
        />
      ) : null}
      <View style={s.actionTop}>
        <PrimaryButton
          icon="check-done"
          text={t("Apply to {{count}}", { count: reviews.length })}
          disabled={busy}
          onPress={() => onApply(answer, category, addLegacyPayments, reviews)}
        />
      </View>
    </Card>
  );
}

function CurrencyCard({
  group,
  busy,
  onConvert,
  onExclude
}: {
  group: ForeignCurrencyGroup;
  busy: boolean;
  onConvert: (rate: number) => void;
  onExclude: () => void;
}) {
  const common = useCommonStyles();
  const s = useReviewStyles();
  const [rateText, setRateText] = useState("");
  const rate = parseMoneyInput(rateText);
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
        hint={t("The original amount is added to each note.")}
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

const useReviewStyles = makeStyles((t) => ({
  actionRow: { paddingHorizontal: t.space.lg, paddingBottom: t.space.md },
  actionTop: { marginTop: t.space.sm }
}));
