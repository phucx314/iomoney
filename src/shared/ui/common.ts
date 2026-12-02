import { StyleSheet } from "react-native";
import { makeStyles, ThemeTokens } from "../../theme";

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
    // Beside a title in a row, the amount stays whole and the title wraps instead.
    flexShrink: 0
  });
  return {
    flex: { flex: 1 },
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
      paddingVertical: space.xs,
      overflow: "hidden",
      ...t.shadow.card
    },
    // A Card made of divided rows. Rows bring their own space.md above and below, so the dividers
    // sit evenly; with the card's space.xs, the first and last row keep the card's side inset.
    rowsCard: { paddingVertical: space.xs, gap: 0 },
    rowsCardRow: { paddingVertical: space.md },
    /** Other content after the last row. */
    rowsCardFooter: { paddingBottom: space.md, gap: space.md },
    rowDivider: { borderBottomWidth: 1, borderBottomColor: c.divider },
    spaced: { marginTop: space.md },
    spacedLarge: { marginTop: space.xl },
    title: { color: c.text, fontSize: type.size.heading, fontFamily: f.extraBold, letterSpacing: type.letterSpacing.tight },
    rowTitle: { color: c.text, fontSize: type.size.body, fontFamily: f.bold },
    rowMeta: { color: c.muted, fontSize: type.size.label, fontFamily: f.medium, marginTop: 2 },
    body: { color: c.subtle, fontSize: type.size.body, fontFamily: f.regular, lineHeight: 20 },
    muted: { color: c.muted, fontSize: type.size.body, fontFamily: f.medium },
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
    detailLabel: { color: c.muted, fontSize: type.size.body, fontFamily: f.medium },
    detailValue: { flexShrink: 1, textAlign: "right", color: c.text, fontSize: type.size.body, fontFamily: f.bold },
    hint: { marginTop: space.xs, color: c.muted, fontSize: type.size.label, fontFamily: f.regular, lineHeight: 17 },
    field: { gap: space.xs + 2 },
    fieldLabel: {
      color: c.subtle,
      fontSize: type.size.label,
      fontFamily: f.bold,
      letterSpacing: type.letterSpacing.normal
    },
    rangeGrid: { flexDirection: "row", gap: space.md },
    disabled: { opacity: 0.45 },
    buttonRow: { flexDirection: "row", gap: space.md },
    buttonStack: { gap: space.sm }
  };
});
