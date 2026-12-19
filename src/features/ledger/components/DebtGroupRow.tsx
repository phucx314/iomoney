import { Pressable, Text, View } from "react-native";
import { canRemind } from "../../../domain/people";
import { Counterparty, DebtPaymentHistory, DebtSummary } from "../../../domain/types";
import { CounterpartyIcon, Icon, PillButton, ProgressBar, SelectedMark, TreeBranch, TreeStem, useCommonStyles } from "../../../shared/components";
import { pickerDateToCsvDate, shortCsvDate } from "../../../shared/date";
import { formatVnd } from "../../../shared/format";
import type { IconName } from "../../../shared/icons/Icon";
import { makeStyles, useTheme } from "../../../theme";
import { markRoom } from "../../../shared/markRoom";
import { t } from "../../../i18n";
import type { DebtListItem } from "./debtGrouping";
import { DebtPaymentThread } from "./DebtPaymentThread";

export type DebtGroupItem = Extract<DebtListItem, { type: "split" }>;

/**
 * One amount split between several people, in the "By debt" list ("Electricity 12 · 2 of 4 paid"):
 * one row, opened to each person's debt, with Remind for those who have not paid. Each debt is
 * still its own: paid, edited and deleted alone; "Delete group" deletes them all after a
 * confirmation. The people hang off a line from the split's mark, as in the "By person" thread
 * (shared/ui/tree.tsx); tapping the line folds the split. A person's chevron opens their payments
 * on a thread of their own under their photo (folded at first).
 */
export function DebtGroupRow({
  item,
  allDebts,
  last,
  expanded,
  selectedDebtSet,
  selectionMode,
  nameOf,
  peopleById,
  onToggle,
  onToggleDebtSelection,
  onOpenPayment,
  onQuickSettle,
  onRemindPerson,
  onDeleteDebts,
  paymentsByDebtId,
  expandedDebtIds,
  onToggleDebtHistory,
  onOpenPaymentEdit,
  onEditGroup
}: {
  item: DebtGroupItem;
  /** Every debt, for the whole split (the list may be filtered) and who can be reminded. */
  allDebts: DebtSummary[];
  last: boolean;
  expanded: boolean;
  selectedDebtSet: Set<number>;
  selectionMode: boolean;
  nameOf: (counterpartyId: number, fallback: string) => string;
  peopleById: Map<number, Counterparty>;
  onToggle: () => void;
  onToggleDebtSelection: (debtId: number) => void;
  onOpenPayment: (debt: DebtSummary) => void;
  onQuickSettle: (debts: DebtSummary[], personName: string) => void;
  onRemindPerson: (counterpartyId: number) => void;
  onDeleteDebts: (debts: DebtSummary[]) => void;
  paymentsByDebtId: Map<number, DebtPaymentHistory[]>;
  /** Debts whose payments are shown (shared with the other rows of the list). */
  expandedDebtIds: number[];
  onToggleDebtHistory: (debtId: number) => void;
  onOpenPaymentEdit: (payment: DebtPaymentHistory) => void;
  /** "Edit group": the whole split in the editor, all its debts at once. */
  onEditGroup: (debts: DebtSummary[]) => void;
}) {
  const styles = useStyles();
  const common = useCommonStyles();
  const { colors, space } = useTheme();
  const first = item.debts[0];
  // Centre of the split's mark (after the selection mark when it shows): where the thread line runs.
  const markX = space.lg + MARK / 2;
  const owedToMe = first.direction === "they_owe_me";
  const tone = owedToMe ? colors.debtReceivable : colors.debtPayable;
  const today = pickerDateToCsvDate(new Date());
  const title = first.note.trim() || t("Split");
  const whole = allDebts.filter((debt) => debt.groupId === item.groupId && !debt.deletedAt);
  const someSelected = item.debts.some((debt) => selectedDebtSet.has(debt.id));
  const allSelected = item.debts.every((debt) => selectedDebtSet.has(debt.id));
  // The whole split selected: one tint over the card, the thread's gutter included. Some of it:
  // the header (while folded) and the selected people's rows.
  const cardSelected = selectionMode && allSelected;
  const meta = [
    t("{{paid}} of {{count}} paid", { paid: item.settledCount, count: item.debts.length }),
    t("Total {{amount}}", { amount: formatVnd(item.principal) }),
    first.date ? shortCsvDate(first.date, today) : null
  ]
    .filter(Boolean)
    .join(" / ");
  // Long press: the whole split in or out of the selection.
  const toggleSelection = () => item.debts.forEach((debt) => (allSelected || !selectedDebtSet.has(debt.id) ? onToggleDebtSelection(debt.id) : undefined));
  return (
    <View style={[!last && styles.divider, cardSelected && styles.selected]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={[title, formatVnd(item.remaining), meta].join(", ")}
        style={({ pressed }) => [styles.row, someSelected && !cardSelected && !expanded && styles.selected, pressed && !someSelected && styles.pressed]}
        onPress={selectionMode ? toggleSelection : onToggle}
        onLongPress={toggleSelection}
      >
        {/* Selected, the split's mark turns into a check, as a person's photo does. */}
        {cardSelected ? (
          <SelectedMark size={MARK} />
        ) : (
          <View style={[styles.mark, { backgroundColor: owedToMe ? colors.debtReceivableSoft : colors.debtPayableSoft }]}>
            <Icon name="people" size={20} color={tone} />
          </View>
        )}
        <View style={styles.text}>
          <View style={styles.header}>
            <Text style={[styles.title, styles.name]} numberOfLines={2}>
              {title}
            </Text>
            <Text style={[common.amountNeutral, styles.amount, { color: tone }]} numberOfLines={1}>
              {formatVnd(item.remaining)}
            </Text>
          </View>
          <Text style={styles.meta} numberOfLines={2}>
            {meta}
          </Text>
          <ProgressBar ratio={item.principal > 0 ? Math.min(1, 1 - item.remaining / item.principal) : 0} color={tone} style={styles.progress} />
        </View>
        <View style={styles.chevron}>
          <Icon name={expanded ? "chevron-up" : "chevron-down"} size={17} color={colors.subtle} />
        </View>
        {expanded ? <TreeStem x={markX} top={space.lg + MARK + 4} onCollapse={onToggle} /> : null}
      </Pressable>
      {expanded ? (
        <View>
          <TreeBranch
            lineX={markX}
            anchorY={CHILD_PAD_V + AVATAR / 2}
            onCollapse={onToggle}
            itemStyle={(index) => (!cardSelected && selectedDebtSet.has(item.debts[index]?.id) ? styles.selectedItem : null)}
          >
            {item.debts.map((debt) => {
              const name = nameOf(debt.counterpartyId, debt.counterpartyName);
              const open = debt.remainingAmount > 0;
              const settleText = owedToMe ? t("Collect all") : t("Pay all");
              const status = !open ? t("Paid") : debt.status === "partial" ? t("Partial") : t("Open");
              const selected = selectedDebtSet.has(debt.id);
              const historyOpen = expandedDebtIds.includes(debt.id);
              const toggleHistory = () => onToggleDebtHistory(debt.id);
              return (
                <View key={debt.id}>
                  <View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={[name, formatVnd(debt.remainingAmount), status].join(", ")}
                      // Selected: the tint is on the thread's item (TreeBranch itemStyle), so it reaches the gutter.
                      style={({ pressed }) => [styles.child, pressed && !selected && styles.pressed]}
                      onPress={() => (selectionMode ? onToggleDebtSelection(debt.id) : onOpenPayment(debt))}
                      onLongPress={() => onToggleDebtSelection(debt.id)}
                    >
                      {selected ? (
                        <SelectedMark size={AVATAR} />
                      ) : (
                        <CounterpartyIcon type={debt.counterpartyType} color={tone} size={AVATAR} photoUri={peopleById.get(debt.counterpartyId)?.avatarUri} name={debt.counterpartyName} />
                      )}
                      <View style={common.flex}>
                        <View style={styles.header}>
                          <Text style={[styles.childName, styles.name]} numberOfLines={2}>
                            {name}
                          </Text>
                          <Text style={[styles.childAmount, { color: open ? tone : colors.muted }]} numberOfLines={1}>
                            {formatVnd(open ? debt.remainingAmount : debt.principal)}
                          </Text>
                          {/* On the name's line, so Remind and Collect all below keep the full width. */}
                          {!selectionMode ? (
                            <Pressable
                              accessibilityLabel={historyOpen ? t("Hide payment history") : t("Show payment history")}
                              accessibilityState={{ expanded: historyOpen }}
                              hitSlop={12}
                              style={[styles.chevron, styles.childChevron]}
                              onPress={(event) => {
                                event.stopPropagation();
                                toggleHistory();
                              }}
                            >
                              <Icon name={historyOpen ? "chevron-up" : "chevron-down"} size={16} color={colors.subtle} />
                            </Pressable>
                          ) : null}
                        </View>
                        <Text style={styles.meta}>{status}</Text>
                        {open && !selectionMode ? (
                          <View style={styles.actions}>
                            {canRemind(debt.counterpartyId, allDebts) ? (
                              <PillButton icon="bell" text={t("Remind")} accessibilityLabel={t("Remind {{name}}", { name })} onPress={() => onRemindPerson(debt.counterpartyId)} />
                            ) : null}
                            <PillButton icon="check" text={settleText} accessibilityLabel={`${settleText}: ${name}`} onPress={() => onQuickSettle([debt], name)} />
                          </View>
                        ) : null}
                      </View>
                    </Pressable>
                    {historyOpen ? <TreeStem x={AVATAR / 2} top={CHILD_PAD_V + AVATAR + 3} onCollapse={toggleHistory} /> : null}
                  </View>
                  {historyOpen ? (
                    <DebtPaymentThread
                      payments={paymentsByDebtId.get(debt.id) ?? NO_PAYMENTS}
                      today={today}
                      lineX={AVATAR / 2}
                      onCollapse={toggleHistory}
                      onOpenPaymentEdit={onOpenPaymentEdit}
                    />
                  ) : null}
                </View>
              );
            })}
          </TreeBranch>
          {!selectionMode ? (
            <View style={styles.footer}>
              <Pill icon="edit" text={t("Edit group")} color={colors.accent} accessibilityLabel={t("Edit the split {{name}}", { name: title })} onPress={() => onEditGroup(whole)} />
              <Pill
                icon="trash"
                text={t("Delete group")}
                color={colors.dangerText}
                accessibilityLabel={t("Delete the {{count}} debts of {{name}}", { count: whole.length, name: title })}
                onPress={() => onDeleteDebts(whole)}
              />
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** A small outlined action: "Delete group" under the people (their own actions are tonal PillButtons, as on a person row). */
function Pill({ icon, text, color, accessibilityLabel, onPress }: { icon: IconName; text: string; color: string; accessibilityLabel: string; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={6}
      style={({ pressed }) => [styles.pill, { borderColor: color }, pressed && styles.pressed]}
      onPress={(event) => {
        event.stopPropagation();
        onPress();
      }}
    >
      <Icon name={icon} size={14} color={color} />
      <Text style={[styles.pillText, { color }]} numberOfLines={1}>
        {text}
      </Text>
    </Pressable>
  );
}

const NO_PAYMENTS: DebtPaymentHistory[] = [];

/** The split's mark, a person's photo, and the room above it: where the thread's lines meet. */
const MARK = 42;
const AVATAR = 30;
const CHILD_PAD_V = 10;

const useStyles = makeStyles((theme) => {
  const { colors: c, space, radius, typography: type } = theme;
  const f = type.fontFamily;
  const line = Math.round(type.size.body * 1.35);
  return {
    divider: { borderBottomWidth: 1, borderBottomColor: c.divider },
    row: { padding: space.lg, flexDirection: "row", alignItems: "flex-start", gap: space.md },
    selected: { backgroundColor: c.selection },
    // A selected item on a thread: reaches 1px under the next one, so two selected neighbours meet
    // without a hairline seam (rounding at their shared edge); the layout is unchanged.
    selectedItem: { backgroundColor: c.selection, marginBottom: -1, paddingBottom: 1 },
    pressed: { backgroundColor: c.surfaceSoft },
    mark: { width: MARK, height: MARK, borderRadius: radius.round, alignItems: "center", justifyContent: "center" },
    text: { flex: 1, minHeight: MARK, justifyContent: "center" },
    header: { flexDirection: "row", alignItems: "flex-start", gap: space.sm },
    name: { flex: 1, minWidth: 0 },
    title: { color: c.text, fontSize: type.size.body, lineHeight: line, includeFontPadding: false, ...markRoom(type.size.body, line), fontFamily: f.bold },
    amount: { marginLeft: "auto", lineHeight: line, includeFontPadding: false },
    meta: { color: c.muted, fontSize: type.size.label, lineHeight: Math.round(type.size.label * 1.35), includeFontPadding: false, ...markRoom(type.size.label, Math.round(type.size.label * 1.35), { top: 3 }), fontFamily: f.medium },
    progress: { marginTop: space.sm, height: 6 },
    chevron: { width: 24, height: 24, alignItems: "center", justifyContent: "center" },
    // A person of the split, on the thread: no panel or dividers, the line and indent show the level.
    child: { minHeight: 52, paddingVertical: CHILD_PAD_V, paddingRight: space.lg, flexDirection: "row", alignItems: "flex-start", gap: space.md },
    childName: { color: c.text, fontSize: type.size.body - 1, lineHeight: 18, includeFontPadding: false, ...markRoom(type.size.body - 1, 18), fontFamily: f.semiBold },
    childAmount: { marginLeft: "auto", fontSize: type.size.body - 1, lineHeight: 18, includeFontPadding: false, fontFamily: f.bold },
    // 12 from the amount, as the chevron column of the payment lines below (DebtPaymentThread); centred on the name's first line.
    childChevron: { marginLeft: space.xs, marginTop: -3 },
    actions: { flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginTop: space.sm },
    pill: {
      maxWidth: "100%",
      height: 30,
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: space.sm + 2,
      borderRadius: radius.round,
      borderWidth: 1,
      backgroundColor: c.surface
    },
    pillText: { flexShrink: 1, fontSize: type.size.label, fontFamily: f.bold },
    footer: { flexDirection: "row", justifyContent: "flex-end", gap: space.sm, paddingRight: space.lg, paddingTop: space.xs, paddingBottom: space.md }
  };
});
