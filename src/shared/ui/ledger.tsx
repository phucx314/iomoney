import { useCallback } from "react";
import { Image, Pressable, StyleProp, Text, View, ViewStyle } from "react-native";
import { categoryIcon, categoryLabel, transactionFlowTone, type TransactionFlowTone } from "../../domain/category";
import { Transaction } from "../../domain/types";
import { makeStyles, paletteColor, softTint, ThemeTokens, useTheme } from "../../theme";
import { markRoom } from "../markRoom";
import { csvDateToKeyLocal, localDateKey } from "../date";
import { compactVnd, formatSignedVnd, formatVndMaybe, maskAmount } from "../format";
import { FitText } from "./fitText";
import { Icon, IconName } from "../icons/Icon";
import { useCommonStyles } from "./common";
import { SelectionMark } from "./layout";
import { t, useI18n } from "../../i18n";

export type MetricTone = "income" | "expense" | "neutral" | "warning" | "debtReceivable" | "debtPayable";

/** Color for a metric / amount tone. */
export function toneColor(theme: ThemeTokens, tone: MetricTone | TransactionFlowTone) {
  const c = theme.colors;
  if (tone === "income") return c.income;
  if (tone === "expense") return c.expense;
  if (tone === "warning") return c.warning;
  if (tone === "debtReceivable" || tone === "debtPayment") return c.debtReceivable;
  if (tone === "debtPayable") return c.debtPayable;
  return c.neutral;
}

/** Returns a function mapping a category name to its theme color. */
export function useCategoryColor() {
  const { categoryPalette } = useTheme();
  return useCallback((category: string) => paletteColor(category || "Other", categoryPalette), [categoryPalette]);
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    iconBox: { position: "relative", borderRadius: radius.md + 2, alignItems: "center", justifyContent: "center" },
    badge: {
      position: "absolute",
      right: -4,
      bottom: -4,
      width: 18,
      height: 18,
      borderRadius: radius.round,
      borderWidth: 2,
      borderColor: c.categoryStroke,
      alignItems: "center",
      justifyContent: "center"
    },
    stackBadge: { right: 10 },
    // Same metrics as the Debts rows (DebtsScreen debtRow): space.lg on all four sides and no
    // minimum height, so one-line and two-line rows keep the same padding around their content.
    // Top-aligned like every row with a leading icon: the icon's top meets the title's, and the
    // amount sits on the title's line, however many lines the note and tags take.
    txRow: {
      padding: space.lg,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: space.md,
      backgroundColor: c.surface
    },
    txRowDivider: { borderBottomWidth: 1, borderBottomColor: c.divider },
    txRowSelected: { backgroundColor: c.selection },
    // Fixed line boxes without Android's font padding keep the note and the meta line close.
    txTitle: { color: c.text, fontSize: type.size.body, lineHeight: Math.round(type.size.body * 1.35), includeFontPadding: false, ...markRoom(type.size.body, Math.round(type.size.body * 1.35)), fontFamily: f.bold },
    txMeta: { flexDirection: "row", alignItems: "center", gap: space.xs, marginTop: 3 },
    txMetaText: {
      color: c.muted,
      fontSize: type.size.label,
      lineHeight: Math.round(type.size.label * 1.35),
      includeFontPadding: false,
      ...markRoom(type.size.label, Math.round(type.size.label * 1.35)),
      fontFamily: f.medium,
      flexShrink: 1
    },
    txDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: c.placeholder },
    amountCol: { alignItems: "flex-end", gap: 3, flexShrink: 0 },
    // The title's line box, so the amount's baseline matches the note's first line.
    amountLine: { lineHeight: Math.round(type.size.body * 1.35) },
    // The selection mark, centred on the 42dp category icon beside it.
    markBox: { height: 42, justifyContent: "center" },
    tagRow: { flexDirection: "row", flexWrap: "wrap", gap: space.xs, marginTop: space.xs },
    tag: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      paddingHorizontal: space.xs + 2,
      paddingVertical: 1,
      maxWidth: "100%",
      borderRadius: radius.round,
      backgroundColor: c.surfaceSoft,
      borderWidth: 1,
      borderColor: c.border
    },
    tagIcon: { flexShrink: 0 },
    tagText: { flexShrink: 1, color: c.subtle, fontSize: type.size.label - 1, includeFontPadding: false, ...markRoom(type.size.label - 1), fontFamily: f.bold },
    metric: {
      flexGrow: 1,
      flexBasis: "45%",
      minHeight: 104,
      borderRadius: radius.card,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      padding: space.md + 2,
      justifyContent: "space-between",
      gap: space.sm,
      ...t.shadow.card
    },
    metricHeader: { flexDirection: "row", alignItems: "center", gap: space.sm },
    metricIcon: { width: 34, height: 34, borderRadius: radius.round, alignItems: "center", justifyContent: "center" },
    metricLabel: { flex: 1, color: c.muted, fontSize: type.size.label, fontFamily: f.bold },
    metricAction: { width: 28, height: 28, borderRadius: radius.round, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceSoft },
    metricValue: { fontSize: type.size.title + 1, fontFamily: f.numeric, fontVariant: ["lining-nums" as const], letterSpacing: type.letterSpacing.tight },
    metricGrid: { flexDirection: "row", flexWrap: "wrap", gap: space.md }
  };
});

export function CategoryIcon({
  category,
  icon,
  flow,
  flowTone,
  cashFlowStacked,
  size = 40
}: {
  category: string;
  icon?: IconName;
  flow?: "income" | "expense";
  flowTone?: TransactionFlowTone;
  cashFlowStacked?: boolean;
  size?: number;
}) {
  const styles = useStyles();
  const theme = useTheme();
  const color = paletteColor(category || "Other", theme.categoryPalette);
  const badgeColor = flowBadgeColor(theme, flow, flowTone);
  const glyphSize = Math.max(18, Math.round(size * 0.52));
  return (
    <View style={[styles.iconBox, { width: size, height: size, backgroundColor: softTint(theme, color) }]}>
      <Icon name={icon ?? categoryIcon(category)} size={glyphSize} color={color} flourish />
      {flow ? (
        <View style={[styles.badge, { backgroundColor: badgeColor }]}>
          <Icon name={flowBadgeIcon(flow, flowTone)} size={11} strokeWidth={2.6} color={theme.colors.onSignal} />
        </View>
      ) : null}
      {cashFlowStacked ? (
        <View style={[styles.badge, styles.stackBadge, { backgroundColor: flow === "expense" ? theme.colors.expense : theme.colors.income }]}>
          <Icon name="minus" size={11} strokeWidth={2.6} color={theme.colors.onSignal} />
        </View>
      ) : null}
    </View>
  );
}

/** For SelectButton's `leading`: the category's own icon in front of its label. */
export function categoryLeading(category: string, size: number) {
  return <CategoryIcon category={category} size={size} />;
}

/** "All categories": the same tinted circle, with a generic four-squares glyph in the accent colour. */
export function AllCategoriesIcon({ size = 40 }: { size?: number }) {
  const styles = useStyles();
  const theme = useTheme();
  return (
    <View style={[styles.iconBox, { width: size, height: size, backgroundColor: softTint(theme, theme.colors.accent) }]}>
      <Icon name="grid" size={Math.max(18, Math.round(size * 0.52))} color={theme.colors.accent} />
    </View>
  );
}

/** First letter of the last word ("Nguyễn Hoàng Minh" -> "M"); accents stay one letter, however they are stored. */
function nameInitial(name: string) {
  const words = name.normalize("NFC").match(/[\p{L}\p{N}]+/gu);
  return words ? Array.from(words[words.length - 1])[0].toLocaleUpperCase("vi") : "";
}

/** Avatar-like icon for a debt counterparty, with a direction badge. */
export function CounterpartyIcon({
  type,
  color,
  badge,
  size = 40,
  photoUri,
  name
}: {
  type: "person" | "organization";
  color: string;
  badge?: "arrow-up" | "arrow-down";
  size?: number;
  /** Contact photo copied into the app. */
  photoUri?: string | null;
  /** Without a photo, the initial of the given name (last word) is shown. */
  name?: string;
}) {
  const styles = useStyles();
  const theme = useTheme();
  const initial = name ? nameInitial(name) : "";
  return (
    <View style={[styles.iconBox, { width: size, height: size, borderRadius: size / 2, backgroundColor: softTint(theme, color) }]}>
      {photoUri ? (
        <Image source={{ uri: photoUri }} style={{ width: size, height: size, borderRadius: size / 2 }} />
      ) : initial ? (
        <Text style={{ color, fontSize: Math.round(size * 0.42), includeFontPadding: false, fontFamily: theme.typography.fontFamily.extraBold }}>{initial}</Text>
      ) : (
        <Icon name={type === "organization" ? "organization" : "person"} size={Math.round(size * 0.5)} color={color} />
      )}
      {badge ? (
        <View style={[styles.badge, { backgroundColor: color }]}>
          <Icon name={badge} size={11} strokeWidth={2.6} color={theme.colors.onSignal} />
        </View>
      ) : null}
    </View>
  );
}

export function useAmountStyle() {
  const common = useCommonStyles();
  return useCallback(
    (tone: TransactionFlowTone | "income" | "expense") => {
      if (tone === "debtReceivable") return common.amountDebtReceivable;
      if (tone === "debtPayable") return common.amountDebtPayable;
      if (tone === "debtPayment") return common.amountDebtPayment;
      return tone === "income" ? common.amountIncome : common.amountExpense;
    },
    [common]
  );
}

export function TransactionListItem({
  tx,
  onPress,
  onLongPress,
  selected,
  disabled,
  selectionMode,
  last,
  style
}: {
  tx: Transaction;
  onPress: () => void;
  onLongPress?: () => void;
  selected?: boolean;
  disabled?: boolean;
  selectionMode?: boolean;
  last?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  // Rows sit in a memoized list: subscribe so a language change redraws them.
  useI18n();
  const styles = useStyles();
  const common = useCommonStyles();
  const theme = useTheme();
  const amountStyle = useAmountStyle();
  const positive = tx.amount > 0;
  const amountTone = transactionFlowTone(tx);
  // A pay-later payment is a real expense / income that also settles a debt: show both badges.
  const showDebtCashFlowStack = Boolean(tx.debtPaymentId) && tx.debtKind === "deferred";
  return (
    <Pressable
      style={({ pressed }) => [
        styles.txRow,
        !last && styles.txRowDivider,
        selected && styles.txRowSelected,
        disabled && common.disabled,
        pressed && !selected && { backgroundColor: theme.colors.surfaceSoft },
        style
      ]}
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
    >
      {selectionMode ? (
        <View style={styles.markBox}>
          <SelectionMark selected={Boolean(selected)} />
        </View>
      ) : null}
      <CategoryIcon category={tx.category} flow={positive ? "income" : "expense"} flowTone={amountTone} cashFlowStacked={showDebtCashFlowStack} size={42} />
      <View style={common.flex}>
        <Text style={styles.txTitle} numberOfLines={2}>
          {tx.note}
        </Text>
        <View style={styles.txMeta}>
          <Text style={styles.txMetaText} numberOfLines={1}>
            {tx.transferId ? `${tx.amount < 0 ? t("From") : t("To")} ${tx.account}` : categoryLabel(tx.category)}
          </Text>
          <View style={styles.txDot} />
          <Text style={styles.txMetaText} numberOfLines={1}>
            {tx.date}
          </Text>
        </View>
        <TransactionTags tx={tx} />
      </View>
      <View style={styles.amountCol}>
        <Text style={[amountStyle(amountTone), styles.amountLine]}>{formatVndMaybe(tx.amount, tx.amountUncertain, formatSignedVnd)}</Text>
        {tx.important ? <Icon name="star-filled" size={14} color={theme.colors.warning} /> : null}
      </View>
    </Pressable>
  );
}

/** Small labels under a row: transfer, upcoming (dated after today), left out of reports. */
function TransactionTags({ tx }: { tx: Transaction }) {
  const styles = useStyles();
  const theme = useTheme();
  const upcoming = csvDateToKeyLocal(tx.date) > localDateKey();
  const debtLabel = tx.debtPaymentId ? `${t("Debt payment")} · ${tx.debtCounterpartyName ?? t("debt")}` : tx.debtId ? `${t("Debt")} · ${tx.debtCounterpartyName ?? t("debt")}` : null;
  if (!tx.transferId && !tx.excludeReport && !upcoming && !debtLabel) return null;
  return (
    <View style={styles.tagRow}>
      {debtLabel ? <Tag icon="people" text={debtLabel} color={tx.debtDirection === "they_owe_me" ? theme.colors.debtReceivable : theme.colors.debtPayable} /> : null}
      {tx.transferId ? <Tag icon="swap" text={t("Transfer")} color={theme.colors.accent} /> : null}
      {upcoming ? <Tag icon="calendar" text={t("Upcoming")} color={theme.colors.warning} /> : null}
      {tx.excludeReport ? <Tag icon="chart-pie" text={t("Not in reports")} color={theme.colors.subtle} /> : null}
    </View>
  );
}

function Tag({ icon, text, color }: { icon: IconName; text: string; color: string }) {
  const styles = useStyles();
  return (
    <View style={styles.tag}>
      <Icon name={icon} size={11} color={color} style={styles.tagIcon} />
      <Text style={styles.tagText} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

export function MetricGrid({ children }: { children: React.ReactNode }) {
  const styles = useStyles();
  return <View style={styles.metricGrid}>{children}</View>;
}

export function Metric({
  label,
  value,
  icon,
  tone,
  isCount,
  onPress,
  actionIcon,
  actionLabel,
  onActionPress,
  formatValue = formatSignedVnd,
  masked
}: {
  label: string;
  value: number;
  icon: IconName;
  tone: MetricTone;
  isCount?: boolean;
  onPress?: () => void;
  actionIcon?: IconName;
  actionLabel?: string;
  onActionPress?: () => void;
  formatValue?: (value: number) => string;
  /** The value shows as a mask in a neutral color (the Dashboard's hidden totals); its line keeps its height. */
  masked?: boolean;
}) {
  const styles = useStyles();
  const theme = useTheme();
  const color = toneColor(theme, tone);
  return (
    <Pressable style={({ pressed }) => [styles.metric, pressed && onPress && { opacity: 0.85 }]} onPress={onPress} disabled={!onPress}>
      <View style={styles.metricHeader}>
        <View style={[styles.metricIcon, { backgroundColor: softTint(theme, color) }]}>
          <Icon name={icon} size={18} color={color} />
        </View>
        <Text style={styles.metricLabel} numberOfLines={2}>
          {label}
        </Text>
        {onActionPress ? (
          <Pressable
            style={styles.metricAction}
            accessibilityLabel={actionLabel ?? t("{{label}} actions", { label })}
            hitSlop={6}
            onPress={(event) => {
              event.stopPropagation();
              onActionPress();
            }}
          >
            <Icon name={actionIcon ?? "chevron-down"} size={16} color={theme.colors.subtle} />
          </Pressable>
        ) : null}
      </View>
      {/* One line that shrinks to fit: wrapping split long amounts mid-number on 360dp phones. */}
      <FitText
        text={isCount ? String(value) : maskAmount(formatValue(value), Boolean(masked))}
        fallback={isCount || masked || formatValue !== formatSignedVnd ? undefined : `${value > 0 ? "+" : ""}${compactVnd(value)}`}
        size={theme.typography.size.title + 1}
        minSize={14}
        style={[styles.metricValue, { color: masked ? theme.colors.muted : color }]}
      />
    </Pressable>
  );
}

function flowBadgeColor(theme: ThemeTokens, flow?: "income" | "expense", tone?: TransactionFlowTone) {
  if (tone === "debtReceivable" || tone === "debtPayment") return theme.colors.debtReceivable;
  if (tone === "debtPayable") return theme.colors.debtPayable;
  return flow === "income" ? theme.colors.income : theme.colors.expense;
}

function flowBadgeIcon(flow: "income" | "expense", tone?: TransactionFlowTone): IconName {
  if (tone === "debtReceivable" || tone === "debtPayable" || tone === "debtPayment") return flow === "income" ? "arrow-down" : "arrow-up";
  return flow === "income" ? "add" : "minus";
}
