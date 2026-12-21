import { memo, ReactNode, RefObject, useCallback, useEffect, useMemo, useRef } from "react";
import { FlatList, NativeScrollEvent, NativeSyntheticEvent, StyleSheet, Text, View } from "react-native";
import { Transaction } from "../../../domain/types";
import { EmptyState, TransactionListItem as BaseTransactionListItem } from "../../../shared/components";
import { makeStyles, useTheme } from "../../../theme";
import { formatNumber } from "../../../shared/format";
import { PullRefreshControl } from "../../../shared/ui/pullRefresh";
import { t } from "../../../i18n";

type LedgerListProps = {
  transactions: Transaction[];
  selectedIds: number[];
  busy: boolean;
  bottomInset: number;
  scrollOffset: number;
  /** Scrolls with the list, above the card (summary tiles, section header). */
  header?: ReactNode;
  /** All rows matching the filter; `transactions` holds the ones read so far. */
  totalCount: number;
  /** Reads the next page; called when the list nears its end. */
  onLoadMore: () => Promise<void> | void;
  onOpenTransaction: (tx: Transaction) => void;
  onToggleSelection: (id: number) => void;
  onScrollOffsetChange: (offset: number) => void;
  /** Also told of every scroll (the screen's collapsing header and back-to-top button). */
  onScrollEvent?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** Content top padding: the height of the block laid over the list's top (default: the usual gap). */
  topInset?: number;
  /** Lets the screen scroll the list (back to the top). */
  listRef?: RefObject<FlatList<Transaction> | null>;
  /** Pull down at the top to refresh (see PullRefreshControl). */
  pullToRefresh?: boolean;
};

/** Memoized: typing in the search box or opening the filter sheet does not redraw the list. */
export const LedgerList = memo(function LedgerList({
  transactions,
  selectedIds,
  busy,
  bottomInset,
  scrollOffset,
  header,
  totalCount,
  onLoadMore,
  onOpenTransaction,
  onToggleSelection,
  onScrollOffsetChange,
  onScrollEvent,
  topInset,
  listRef: givenRef,
  pullToRefresh
}: LedgerListProps) {
  const styles = useStyles();
  const { space } = useTheme();
  const ownRef = useRef<FlatList<Transaction>>(null);
  const listRef = givenRef ?? ownRef;
  const selectionMode = selectedIds.length > 0;
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const canLoadMore = transactions.length < totalCount;
  // One page at a time, even if the end is reached several times while it loads.
  const loadingMore = useRef(false);

  // The rows sit in one card, like the Debts list. Each row draws its own part
  // of the card (the first one the top, the last one the bottom) so the list
  // stays virtualized.
  const renderTransaction = useCallback(
    ({ item, index }: { item: Transaction; index: number }) => (
      <View
        style={[
          styles.cardSide,
          index === 0 && styles.cardTop,
          !canLoadMore && index === transactions.length - 1 && styles.cardBottom
        ]}
      >
        <MemoTransactionListItem
          tx={item}
          selected={selectedIdSet.has(item.id)}
          disabled={busy}
          selectionMode={selectionMode}
          onOpenTransaction={onOpenTransaction}
          onToggleSelection={onToggleSelection}
          last={!canLoadMore && index === transactions.length - 1}
        />
      </View>
    ),
    [busy, canLoadMore, onOpenTransaction, onToggleSelection, selectedIdSet, selectionMode, styles, transactions.length]
  );

  const loadMoreTransactions = useCallback(() => {
    if (!canLoadMore || loadingMore.current) return;
    loadingMore.current = true;
    Promise.resolve(onLoadMore()).finally(() => {
      loadingMore.current = false;
    });
  }, [canLoadMore, onLoadMore]);

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    onScrollOffsetChange(Math.max(0, event.nativeEvent.contentOffset.y));
    onScrollEvent?.(event);
  };

  useEffect(() => {
    const timeout = setTimeout(() => listRef.current?.scrollToOffset({ offset: scrollOffset, animated: false }), 0);
    return () => clearTimeout(timeout);
  }, [scrollOffset]);

  return (
    <View style={styles.shell}>
      <FlatList
        ref={listRef}
        data={transactions}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={[styles.content, { paddingBottom: space.pageBottom + bottomInset }, topInset !== undefined && { paddingTop: topInset }]}
        renderItem={renderTransaction}
        initialNumToRender={8}
        maxToRenderPerBatch={12}
        updateCellsBatchingPeriod={50}
        windowSize={9}
        removeClippedSubviews
        onEndReached={loadMoreTransactions}
        onEndReachedThreshold={0.6}
        onScroll={handleScroll}
        scrollEventThrottle={100}
        refreshControl={pullToRefresh ? <PullRefreshControl progressViewOffset={topInset} /> : undefined}
        ListHeaderComponent={<View>{header}</View>}
        ListEmptyComponent={
          <View style={[styles.cardSide, styles.cardTop, styles.cardBottom]}>
            <EmptyState variant="ledger" title={t("No matching transactions")} text={t("Try another search or reset the filters.")} />
          </View>
        }
        ListFooterComponent={
          canLoadMore ? (
            <View style={[styles.cardSide, styles.cardBottom]}>
              <Text style={styles.footer}>
                {t("Showing {{shown}} of {{total}}", { shown: formatNumber(transactions.length), total: formatNumber(totalCount) })}
              </Text>
            </View>
          ) : null
        }
      />
    </View>
  );
});

const MemoTransactionListItem = memo(function MemoTransactionListItem({
  tx,
  selected,
  disabled,
  selectionMode,
  onOpenTransaction,
  onToggleSelection,
  last
}: {
  tx: Transaction;
  selected: boolean;
  disabled: boolean;
  selectionMode: boolean;
  onOpenTransaction: (tx: Transaction) => void;
  onToggleSelection: (id: number) => void;
  last: boolean;
}) {
  const handlePress = useCallback(() => {
    if (selectionMode) onToggleSelection(tx.id);
    else onOpenTransaction(tx);
  }, [onOpenTransaction, onToggleSelection, selectionMode, tx]);
  const handleLongPress = useCallback(() => {
    onToggleSelection(tx.id);
  }, [onToggleSelection, tx.id]);

  return (
    <BaseTransactionListItem
      tx={tx}
      selected={selected}
      disabled={disabled}
      selectionMode={selectionMode}
      last={last}
      onPress={handlePress}
      onLongPress={handleLongPress}
    />
  );
});

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const side = { backgroundColor: c.surface, borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth, borderColor: c.border };
  return {
    shell: { flex: 1 },
    content: { flexGrow: 1, paddingHorizontal: space.lg, paddingTop: space.md },
    // Same look as ListCard (common.listCard), split across the rows.
    cardSide: { ...side, overflow: "hidden" },
    cardTop: { borderTopWidth: StyleSheet.hairlineWidth, borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card },
    cardBottom: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomLeftRadius: radius.card, borderBottomRightRadius: radius.card },
    footer: { paddingVertical: space.md, textAlign: "center", color: c.muted, fontSize: type.size.label, fontFamily: type.fontFamily.semiBold }
  };
});
