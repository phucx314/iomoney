import { memo, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  Text,
  View
} from "react-native";
import { Transaction } from "../../../domain/types";
import { EmptyState, Icon, TransactionListItem as BaseTransactionListItem } from "../../../shared/components";
import { makeStyles, useTheme } from "../../../theme";
import { FrostedFill } from "../../../shared/ui/frosted";
import { formatNumber } from "../../../shared/format";
import { t } from "../../../i18n";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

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
  onScrollOffsetChange
}: LedgerListProps) {
  const styles = useStyles();
  const theme = useTheme();
  const { space } = theme;
  const listRef = useRef<FlatList<Transaction>>(null);
  const topButtonProgress = useRef(new Animated.Value(0)).current;
  const [currentScrollY, setCurrentScrollY] = useState(scrollOffset);
  const [atListEnd, setAtListEnd] = useState(false);
  const selectionMode = selectedIds.length > 0;
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const canLoadMore = transactions.length < totalCount;
  // One page at a time, even if the end is reached several times while it loads.
  const loadingMore = useRef(false);
  // Hidden at the end of the list, where it would cover the last row.
  const showBackToTop = currentScrollY > 520 && !atListEnd;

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
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const offsetY = Math.max(0, contentOffset.y);
    setCurrentScrollY(offsetY);
    setAtListEnd(contentSize.height - (offsetY + layoutMeasurement.height) <= space.pageBottom + bottomInset);
    onScrollOffsetChange(offsetY);
  };

  const scrollToTop = () => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
    setCurrentScrollY(0);
    onScrollOffsetChange(0);
  };

  useEffect(() => {
    const timeout = setTimeout(() => listRef.current?.scrollToOffset({ offset: scrollOffset, animated: false }), 0);
    setCurrentScrollY(scrollOffset);
    return () => clearTimeout(timeout);
  }, [scrollOffset]);

  useEffect(() => {
    Animated.timing(topButtonProgress, {
      toValue: showBackToTop ? 1 : 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true
    }).start();
  }, [showBackToTop, topButtonProgress]);

  return (
    <View style={styles.shell}>
      <FlatList
        ref={listRef}
        data={transactions}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={[styles.content, { paddingBottom: space.pageBottom + bottomInset }]}
        renderItem={renderTransaction}
        initialNumToRender={14}
        maxToRenderPerBatch={12}
        updateCellsBatchingPeriod={50}
        windowSize={9}
        removeClippedSubviews
        onEndReached={loadMoreTransactions}
        onEndReachedThreshold={0.6}
        onScroll={handleScroll}
        scrollEventThrottle={100}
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
      <AnimatedPressable
        pointerEvents={showBackToTop ? "auto" : "none"}
        style={[
          styles.topButton,
          { bottom: space.pageBottom + bottomInset - space.sm },
          {
            opacity: topButtonProgress,
            transform: [
              { translateY: topButtonProgress.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) },
              { scale: topButtonProgress.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }
            ]
          }
        ]}
        onPress={scrollToTop}
      >
        <FrostedFill />
        <Icon name="arrow-up" size={16} color={theme.colors.accent} />
        <Text style={styles.topButtonText}>{t("Top")}</Text>
      </AnimatedPressable>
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
    cardTop: { borderTopWidth: StyleSheet.hairlineWidth, borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card, paddingTop: space.xs },
    cardBottom: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomLeftRadius: radius.card, borderBottomRightRadius: radius.card, paddingBottom: space.xs },
    footer: { paddingVertical: space.md, textAlign: "center", color: c.muted, fontSize: type.size.label, fontFamily: type.fontFamily.semiBold },
    topButton: {
      position: "absolute",
      alignSelf: "center",
      minHeight: 40,
      borderRadius: radius.round,
      borderWidth: 1,
      borderColor: c.floatingBorder,
      overflow: "hidden",
      paddingHorizontal: space.md,
      flexDirection: "row",
      alignItems: "center",
      gap: space.xs,
      zIndex: 4,
      ...t.shadow.raised
    },
    topButtonText: { color: c.accent, fontSize: type.size.label + 1, fontFamily: type.fontFamily.bold }
  };
});
