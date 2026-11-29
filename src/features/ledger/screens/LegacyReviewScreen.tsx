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
  resolveRecurringDuplicate
} from "../../../data/db";
import {
  Card,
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
  scrollOffset: number;
  onScrollOffsetChange: (offset: number) => void;
};

/**
 * Old data the app does not fix on its own: the user decides each item here.
 * Every change goes through Undo, and nothing is ever hard deleted.
 */
export function LegacyReviewScreen({ categories, onBack, onChanged, notify, scrollOffset, onScrollOffsetChange }: LegacyReviewScreenProps) {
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
            {state.legacyDebts.map((review) => (
              <LegacyDebtCard
                key={review.itemId}
                review={review}
                categories={categories}
                busy={busy}
                onCash={() => act(() => resolveLegacyDebt(review.itemId, "cash"), t("Kept: money moved."))}
                onDeferred={(category) =>
                  act(() => resolveLegacyDebt(review.itemId, "deferred", category), t("Now pay later: payments count as {{category}}.", { category }))
                }
              />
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
  onCash,
  onDeferred
}: {
  review: LegacyDebtReview;
  categories: string[];
  busy: boolean;
  onCash: () => void;
  onDeferred: (category: string) => void;
}) {
  const common = useCommonStyles();
  const s = useReviewStyles();
  const { debt } = review;
  const [choosing, setChoosing] = useState(false);
  const [category, setCategory] = useState(categories[0] ?? "Other");
  const theyOwe = debt.direction === "they_owe_me";
  return (
    <Card style={common.spaced}>
      <Text style={common.rowTitle}>
        {theyOwe ? t("{{name}} owes you", { name: debt.counterpartyName }) : t("You owe {{name}}", { name: debt.counterpartyName })} {formatVnd(debt.principal)}
      </Text>
      <Text style={common.rowMeta}>
        {debt.date}
        {debt.note ? ` / ${debt.note}` : ""} / {t("paid {{amount}}", { amount: formatVnd(debt.paidAmount) })}
        {debt.legacyPaymentCount > 0 ? ` / ${t("{{count}} old payments not in the ledger", { count: debt.legacyPaymentCount })}` : ""}
      </Text>
      <Text style={[common.hint, s.actionTop]}>
        {theyOwe ? t("When you saved it, did you actually hand over the money?") : t("When you saved it, did you actually receive the money?")}
      </Text>
      {choosing ? (
        <>
          <SelectButton title={t("What did you spend it on? (category of the payments)")} options={categories.length > 0 ? categories : ["Other"]} value={category} onChange={setCategory} />
          <Text style={common.hint}>
            {theyOwe
              ? t("The opening debt row goes to Trash. Payments already made become income in this category on the day they were paid.")
              : t("The opening debt row goes to Trash. Payments already made become expense in this category on the day they were paid.")}
          </Text>
          <View style={[common.buttonRow, s.actionTop]}>
            <View style={common.flex}>
              <SecondaryButton icon="close" text={t("Back")} disabled={busy} onPress={() => setChoosing(false)} />
            </View>
            <View style={common.flex}>
              <PrimaryButton icon="check" text={t("Pay later")} disabled={busy} onPress={() => onDeferred(category)} />
            </View>
          </View>
        </>
      ) : (
        <View style={[common.buttonRow, s.actionTop]}>
          <View style={common.flex}>
            <SecondaryButton icon="calendar" text={t("No, pay later")} disabled={busy} onPress={() => setChoosing(true)} />
          </View>
          <View style={common.flex}>
            <PrimaryButton icon="cash" text={t("Yes, money moved")} disabled={busy} onPress={onCash} />
          </View>
        </View>
      )}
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
