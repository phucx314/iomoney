import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
import {
  convertCurrencyToVnd,
  excludeCurrencyFromReports,
  ForeignCurrencyGroup,
  getLegacyReviewState,
  keepAsIncomeOrExpense,
  LegacyReviewState,
  pairAsTransfer,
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
  SignalCard,
  TransactionListItem,
  useCommonStyles
} from "../../../shared/components";
import { formatVnd } from "../../../shared/format";
import { parseMoneyInput } from "../../../shared/moneyInput";
import { makeStyles, useTheme } from "../../../theme";

type LegacyReviewScreenProps = {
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
export function LegacyReviewScreen({ onBack, onChanged, notify, scrollOffset, onScrollOffsetChange }: LegacyReviewScreenProps) {
  const common = useCommonStyles();
  const s = useReviewStyles();
  const { colors } = useTheme();
  const [state, setState] = useState<LegacyReviewState | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setState(await getLegacyReviewState());
    } catch (error) {
      notify(error instanceof Error ? error.message : "Cannot load review items");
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
      notify(error instanceof Error ? error.message : "Change failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={common.content}>
      <ScreenHeader title="Review old data" subtitle="Things only you can decide" onBack={onBack} />
      <ScrollScreen scrollOffset={scrollOffset} onScrollOffsetChange={onScrollOffsetChange}>
        {state && state.total === 0 ? (
          <Card>
            <EmptyState variant="generic" title="All clear" text="Nothing in your old data needs a decision." />
          </Card>
        ) : null}

        {state && state.recurringDuplicates.length > 0 ? (
          <>
            <SectionHeader
              title="Repeated twice"
              subtitle="An older version added these repeating rows twice. You edited one copy, so the app kept both."
              first
            />
            {state.recurringDuplicates.map((review) => (
              <ListCard key={review.itemId} style={common.spaced}>
                {review.rows.map((row, index) => (
                  <View key={row.id}>
                    <TransactionListItem tx={row} onPress={() => undefined} last={index === review.rows.length - 1} />
                    <View style={s.actionRow}>
                      <SecondaryButton
                        icon="trash"
                        text="Move this copy to Trash"
                        disabled={busy}
                        onPress={() => act(() => resolveRecurringDuplicate(review.itemId, row.id), "Copy moved to Trash.")}
                      />
                    </View>
                  </View>
                ))}
                <View style={s.actionRow}>
                  <SecondaryButton
                    icon="check"
                    text="Keep both"
                    disabled={busy}
                    onPress={() => act(() => resolveRecurringDuplicate(review.itemId, null), "Both rows kept.")}
                  />
                </View>
              </ListCard>
            ))}
          </>
        ) : null}

        {state && state.transferSuggestions.length > 0 ? (
          <>
            <SectionHeader
              title="Possible transfers"
              subtitle="Same amount, out of one account and into another within a day. A transfer is not income or expense."
              first={state.recurringDuplicates.length === 0}
            />
            {state.transferSuggestions.map((pair) => (
              <ListCard key={`${pair.out.id}-${pair.into.id}`} style={common.spaced}>
                <TransactionListItem tx={pair.out} onPress={() => undefined} />
                <TransactionListItem tx={pair.into} onPress={() => undefined} last />
                <View style={[s.actionRow, common.buttonRow]}>
                  <View style={common.flex}>
                    <SecondaryButton
                      icon="close"
                      text="Keep as is"
                      disabled={busy}
                      onPress={() => act(() => keepAsIncomeOrExpense([pair.out.id, pair.into.id]), "Kept as income / expense.")}
                    />
                  </View>
                  <View style={common.flex}>
                    <PrimaryButton
                      icon="swap"
                      text="Pair as transfer"
                      disabled={busy}
                      onPress={() => act(() => pairAsTransfer(pair.out.id, pair.into.id), "Paired as one transfer.")}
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
              title="Transfers with no other side"
              subtitle="Marked transfer, so reports still count them as income. No matching money-out row was found."
              first={state.recurringDuplicates.length === 0 && state.transferSuggestions.length === 0}
            />
            <ListCard>
              {state.unpairedTransfers.map((row, index) => (
                <TransactionListItem key={row.id} tx={row} onPress={() => undefined} last={index === state.unpairedTransfers.length - 1} />
              ))}
            </ListCard>
            <View style={[common.buttonStack, common.spaced]}>
              <SecondaryButton
                icon="check"
                text={`Keep all ${state.unpairedTransfers.length} as income`}
                disabled={busy}
                onPress={() => act(() => keepAsIncomeOrExpense(state.unpairedTransfers.map((row) => row.id)), "Kept as income.")}
              />
            </View>
          </>
        ) : null}

        {state && state.foreignCurrencies.length > 0 ? (
          <>
            <SectionHeader title="Other currencies" subtitle="IOMoney now uses VND only. Convert these rows, or keep them out of reports." />
            {state.foreignCurrencies.map((group) => (
              <CurrencyCard
                key={group.currency}
                group={group}
                busy={busy}
                onConvert={(rate) => act(() => convertCurrencyToVnd(group.currency, rate), `${group.currency} rows converted to VND.`)}
                onExclude={() => act(() => excludeCurrencyFromReports(group.currency), `${group.currency} rows left out of reports.`)}
              />
            ))}
          </>
        ) : null}

        {state && state.total > 0 ? (
          <SignalCard
            icon="info"
            color={colors.accent}
            title="Nothing is lost"
            text="Every change here can be undone from Undo, and rows only ever go to Trash."
            style={common.spacedLarge}
          />
        ) : null}
      </ScrollScreen>
    </View>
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
        {group.count} row{group.count === 1 ? "" : "s"} in {group.currency}
      </Text>
      <Text style={common.rowMeta}>
        Total {group.total.toLocaleString("en-US")} {group.currency}
        {rate > 0 ? ` = ${formatVnd(Math.round(group.total * rate))}` : ""}
      </Text>
      <Field
        label={`VND for 1 ${group.currency}`}
        value={rateText}
        onChangeText={setRateText}
        keyboardType="decimal-pad"
        hint="The original amount is added to each note."
      />
      <View style={[common.buttonRow, s.actionTop]}>
        <View style={common.flex}>
          <SecondaryButton icon="chart-pie" text="Leave out of reports" disabled={busy} onPress={onExclude} />
        </View>
        <View style={common.flex}>
          <PrimaryButton icon="check" text="Convert" disabled={busy || !(rate > 0)} onPress={() => onConvert(rate)} />
        </View>
      </View>
    </Card>
  );
}

const useReviewStyles = makeStyles((t) => ({
  actionRow: { paddingHorizontal: t.space.lg, paddingBottom: t.space.md },
  actionTop: { marginTop: t.space.sm }
}));
