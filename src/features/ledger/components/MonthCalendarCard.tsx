import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleProp, Text, View, ViewStyle } from "react-native";
import { getDailyTotals } from "../../../data/db";
import { calendarToday, DayTotals, monthCalendar, monthGrid, shiftMonth } from "../../../domain/monthCalendar";
import { t } from "../../../i18n";
import { Card, Icon } from "../../../shared/components";
import { compactVnd, formatSignedNumber, monthLabel } from "../../../shared/format";
import { makeStyles, useTheme, withAlpha } from "../../../theme";

/** The expense color's strength for heat levels 0..4 (0: no tint). */
const HEAT_ALPHA = [0, 0.1, 0.2, 0.32, 0.46];

/**
 * The Dashboard's month calendar: each day tinted by what was spent (the month's biggest day the
 * darkest) with its net below the day number; the month's income and expense under the grid.
 * Opens on this month, its own arrows change it (the Dashboard's period is left alone). Tapping a
 * day opens the Ledger on that day.
 */
export function MonthCalendarCard({
  refreshKey,
  onOpenDay,
  style
}: {
  /** Changes whenever the ledger's data does (the Dashboard's summary): the month is read again. */
  refreshKey: unknown;
  onOpenDay: (date: string) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const today = calendarToday();
  // Monday first (the Vietnamese week).
  const weekdays = [t("Mo"), t("Tu"), t("We"), t("Th"), t("Fr"), t("Sa"), t("Su")];
  const [month, setMonth] = useState(today.month);
  const [totals, setTotals] = useState<DayTotals[]>([]);
  useEffect(() => {
    let live = true;
    getDailyTotals(month)
      .then((rows) => live && setTotals(rows))
      .catch(() => live && setTotals([]));
    return () => {
      live = false;
    };
  }, [month, refreshKey]);
  const weeks = useMemo(() => monthGrid(month), [month]);
  const calendar = useMemo(() => monthCalendar(totals), [totals]);
  const signColor = (value: number) => (value > 0 ? colors.income : value < 0 ? colors.expense : colors.muted);
  const signed = (value: number) => (value > 0 ? `+${compactVnd(value)}` : compactVnd(value));

  return (
    <Card style={[styles.card, style]}>
      <View style={styles.header}>
        <Icon name="calendar" size={18} color={colors.accent} />
        <Text style={styles.title} numberOfLines={1}>
          {monthLabel(month)}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t("Previous month")} hitSlop={6} style={({ pressed }) => [styles.arrow, pressed && styles.pressed]} onPress={() => setMonth(shiftMonth(month, -1))}>
          <Icon name="chevron-left" size={18} color={colors.text} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t("Next month")} hitSlop={6} style={({ pressed }) => [styles.arrow, pressed && styles.pressed]} onPress={() => setMonth(shiftMonth(month, 1))}>
          <Icon name="chevron-right" size={18} color={colors.text} />
        </Pressable>
      </View>

      <View>
        <View style={styles.week}>
          {weekdays.map((day, column) => (
            <Text key={column} style={styles.weekday} numberOfLines={1}>
              {day}
            </Text>
          ))}
        </View>
        {weeks.map((week, row) => (
          <View key={row} style={styles.week}>
            {week.map((cell, column) => {
              if (!cell) return <View key={column} style={styles.cell} />;
              const day = calendar.days[cell.date];
              const isToday = cell.date === today.date;
              return (
                <Pressable
                  key={column}
                  accessibilityRole="button"
                  accessibilityLabel={
                    day
                      ? t("{{date}}: income {{income}}, expense {{expense}}", { date: cell.date, income: compactVnd(day.income), expense: compactVnd(day.expense) })
                      : cell.date
                  }
                  style={({ pressed }) => [
                    styles.cell,
                    styles.day,
                    day?.heat ? { backgroundColor: withAlpha(colors.expense, HEAT_ALPHA[day.heat]) } : null,
                    isToday && styles.today,
                    pressed && styles.pressed
                  ]}
                  onPress={() => onOpenDay(cell.date)}
                >
                  <Text style={[styles.dayNumber, isToday && styles.todayNumber]}>{cell.day}</Text>
                  {/* Always there (a no-break space without a net), so every day number sits at the same height. */}
                  <Text style={[styles.net, day ? { color: signColor(day.net) } : null]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                    {day && day.net !== 0 ? signed(day.net) : " "}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText} numberOfLines={1}>
          {t("Income")} <Text style={[styles.total, { color: signColor(calendar.income) }]}>{formatSignedNumber(calendar.income)}</Text>
        </Text>
        <Text style={styles.footerText} numberOfLines={1}>
          {t("Expense")} <Text style={[styles.total, { color: signColor(-calendar.expense) }]}>{formatSignedNumber(-calendar.expense)}</Text>
        </Text>
      </View>
    </Card>
  );
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    card: { gap: space.sm },
    header: { flexDirection: "row", alignItems: "center", gap: space.sm },
    title: { flex: 1, color: c.text, fontSize: type.size.bodyLarge, includeFontPadding: false, fontFamily: f.extraBold },
    arrow: { width: 32, height: 32, borderRadius: radius.round, alignItems: "center", justifyContent: "center", backgroundColor: c.surfaceSoft },
    week: { flexDirection: "row", gap: 2, marginTop: 2 },
    weekday: { flex: 1, textAlign: "center", color: c.muted, fontSize: type.size.caption, fontFamily: f.bold, paddingBottom: space.xxs },
    // About 40dp wide on a 360dp phone: the day number, and the net under it.
    cell: { flex: 1, height: 42 },
    day: { alignItems: "center", justifyContent: "center", gap: 1, borderRadius: radius.xs },
    today: { borderWidth: 1.5, borderColor: c.accent },
    dayNumber: { color: c.text, fontSize: type.size.label, fontFamily: f.bold, includeFontPadding: false },
    todayNumber: { color: c.accent },
    net: { fontSize: type.size.micro, fontFamily: f.bold, fontVariant: ["lining-nums" as const], includeFontPadding: false, paddingHorizontal: 1 },
    footer: { flexDirection: "row", justifyContent: "space-between", gap: space.md, borderTopWidth: 1, borderTopColor: c.divider, paddingTop: space.sm },
    footerText: { flexShrink: 1, color: c.muted, fontSize: type.size.label, fontFamily: f.semiBold },
    total: { fontFamily: f.numeric, fontVariant: ["lining-nums" as const] },
    pressed: { opacity: 0.6 }
  };
});
