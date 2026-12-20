import { StyleSheet } from "react-native";
import { makeStyles, ThemeTokens } from "../../theme";
import { markRoom } from "../markRoom";

/** The house opacity of a pressed control (buttons, rows, chips). */
export const PRESSED_OPACITY = 0.82;
/** Line height of `hint` text: HintNote centres its icon on one line of this height. */
export const HINT_LINE = 17;
/** The house opacity of the unchosen options beside a chosen one (filter chips). */
export const DIMMED_OPACITY = 0.6;
/** How much of the text color tints a chosen segment or chip on a colored surface (the hero). */
export const SELECTED_FILL = 0.2;
/** How much of the text color tints a quiet cell on a colored surface (the hero calendar's days without a tint). */
export const QUIET_FILL = 0.07;
/**
 * How long a view switch inside a card takes (the Dashboard hero's Totals | Calendar): the new
 * card's height eases to the new content's (Easing.out cubic) and the content fades in. Not played
 * when the phone asks to reduce motion.
 */
export const SWITCH_DURATION_MS = 250;

/** Styles reused across many screens. Screen-specific styles live next to each screen. */
export const useCommonStyles = makeStyles((t: ThemeTokens) => {
  const { colors: c, typography: type, space, radius } = t;
  const f = type.fontFamily;
  const amount = (color: string) => ({
    color,
    fontSize: type.size.body,
    fontFamily: f.numeric,
    letterSpacing: type.letterSpacing.tight,
    fontVariant: ["tabular-nums" as const, "lining-nums" as const],
    includeFontPadding: false,
    // Beside a title in a row, the amount stays whole and the title wraps instead.
    flexShrink: 0
  });
  const muted = { color: c.muted, fontSize: type.size.body, fontFamily: f.medium, includeFontPadding: false };
  const mutedRoom = markRoom(type.size.body);
  return {
    flex: { flex: 1 },
    pressed: { opacity: PRESSED_OPACITY },
    row: { flexDirection: "row", alignItems: "center", gap: space.md },
    content: { flex: 1 },
    contentPad: { paddingHorizontal: space.lg, paddingTop: space.md },
    card: {
      backgroundColor: c.surface,
      borderRadius: radius.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.border,
      padding: space.lg,
      gap: space.md,
      ...t.shadow.card
    },
    listCard: {
      backgroundColor: c.surface,
      borderRadius: radius.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.border,
      // No padding of its own: the rows bring space.lg on all four sides, edge rows included.
      overflow: "hidden",
      ...t.shadow.card
    },
    // A Card made of divided rows. The card gives space.lg at the sides and rows bring their own
    // space.lg above and below, so every row is padded evenly on all four sides, edge rows included.
    rowsCard: { paddingVertical: 0, gap: 0 },
    rowsCardRow: { paddingVertical: space.lg },
    /**
     * A muted line in place of the rows ("No debts with this person yet."): a row's space.lg above
     * and below, on top of muted's room for marks. Not [muted, rowsCardRow]: muted's paddingTop
     * would win over the row's paddingVertical and leave the line against the card's edges.
     */
    rowsCardNote: { ...muted, ...mutedRoom, paddingTop: mutedRoom.paddingTop + space.lg, paddingBottom: mutedRoom.paddingBottom + space.lg },
    /** Other content after the last row. */
    rowsCardFooter: { paddingBottom: space.lg, gap: space.md },
    rowDivider: { borderBottomWidth: 1, borderBottomColor: c.divider },
    spaced: { marginTop: space.md },
    spacedLarge: { marginTop: space.xl },
    title: { color: c.text, fontSize: type.size.heading, fontFamily: f.extraBold, letterSpacing: type.letterSpacing.tight },
    // Android's font padding is about 3dp above our fonts and 1dp below, so rows looked top-heavy:
    // fixed line boxes without it, as in the Ledger rows (ledger.tsx).
    rowTitle: { color: c.text, fontSize: type.size.body, lineHeight: Math.round(type.size.body * 1.35), includeFontPadding: false, ...markRoom(type.size.body, Math.round(type.size.body * 1.35)), fontFamily: f.bold },
    rowMeta: { color: c.muted, fontSize: type.size.label, lineHeight: Math.round(type.size.label * 1.35), includeFontPadding: false, ...markRoom(type.size.label, Math.round(type.size.label * 1.35), { top: 2 }), fontFamily: f.medium },
    body: { color: c.subtle, fontSize: type.size.body, fontFamily: f.regular, lineHeight: 20, includeFontPadding: false, ...markRoom(type.size.body, 20) },
    muted: { ...muted, ...mutedRoom },
    label: {
      color: c.muted,
      fontSize: type.size.caption,
      fontFamily: f.bold,
      textTransform: "uppercase",
      letterSpacing: type.letterSpacing.wide
    },
    amountIncome: amount(c.income),
    amountExpense: amount(c.expense),
    amountNeutral: amount(c.neutral),
    amountWarning: amount(c.warning),
    amountDebtReceivable: amount(c.debtReceivable),
    amountDebtPayable: amount(c.debtPayable),
    amountDebtPayment: amount(c.debtReceivable),
    detailRow: {
      minHeight: 46,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: space.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.divider
    },
    detailRowLast: { borderBottomWidth: 0 },
    detailLabel: { color: c.muted, fontSize: type.size.body, fontFamily: f.medium, includeFontPadding: false, ...markRoom(type.size.body) },
    detailValue: { flexShrink: 1, textAlign: "right", color: c.text, fontSize: type.size.body, fontFamily: f.bold, includeFontPadding: false, ...markRoom(type.size.body) },
    hint: { color: c.muted, fontSize: type.size.label, fontFamily: f.regular, lineHeight: HINT_LINE, includeFontPadding: false, ...markRoom(type.size.label, HINT_LINE, { top: space.xs }) },
    field: { gap: space.xs + 2 },
    fieldLabel: {
      color: c.subtle,
      fontSize: type.size.label,
      fontFamily: f.bold,
      includeFontPadding: false,
      ...markRoom(type.size.label),
      letterSpacing: type.letterSpacing.normal
    },
    rangeGrid: { flexDirection: "row", gap: space.md },
    disabled: { opacity: 0.45 },
    buttonRow: { flexDirection: "row", gap: space.md },
    buttonStack: { gap: space.sm }
  };
});
