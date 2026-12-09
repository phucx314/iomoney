import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { getDailyTotals } from "../../../data/db";
import { calendarToday, DayTotals, MonthCalendar, monthCalendar, monthGrid } from "../../../domain/monthCalendar";
import { t } from "../../../i18n";
import { compactVnd } from "../../../shared/format";
import { FrostedFill } from "../../../shared/ui/frosted";
import { makeStyles, useTheme, withAlpha } from "../../../theme";

/** The strength of the hero's negative color under a day, for heat levels 0..4 (0: no tint). */
const HEAT_ALPHA = [0, 0.16, 0.28, 0.42, 0.58];
/** From this level the net is drawn in the hero's text color: the +/- colors fade into the tint. */
const STRONG_HEAT = 3;

/**
 * The month's days and totals for the hero's calendar mode, read again whenever `refreshKey`
 * changes. Nothing is read while `active` is false (the hero shows its totals).
 */
export function useMonthCalendar(month: string, active: boolean, refreshKey: unknown): MonthCalendar {
  const [totals, setTotals] = useState<{ month: string; days: DayTotals[] }>({ month: "", days: [] });
  useEffect(() => {
    if (!active) return;
    let live = true;
    getDailyTotals(month)
      .then((days) => live && setTotals({ month, days }))
      .catch(() => live && setTotals({ month, days: [] }));
    return () => {
      live = false;
    };
  }, [month, active, refreshKey]);
  // Another month's days are not shown while this one loads.
  return useMemo(() => monthCalendar(totals.month === month ? totals.days : []), [totals, month]);
}

/**
 * The Dashboard hero's calendar: the month (its own, chosen with the hero's arrows; the Dashboard's
 * period is not used), each day tinted by what was spent (the biggest day the darkest) with its net
 * below the day number. Tapping a day opens the Ledger on that day.
 */
export function HeroCalendar({
  month,
  calendar,
  solidBase,
  onOpenDay
}: {
  /** "yyyy-mm". */
  month: string;
  calendar: MonthCalendar;
  /** The hero's color under the frosted panel (FrostedFill). */
  solidBase: string;
  onOpenDay: (date: string) => void;
}) {
  const styles = useStyles();
  const theme = useTheme();
  const { colors } = theme;
  const today = calendarToday();
  // Monday first (the Vietnamese week).
  const weekdays = [t("Mo"), t("Tu"), t("We"), t("Th"), t("Fr"), t("Sa"), t("Su")];
  const weeks = useMemo(() => monthGrid(month), [month]);
  const signColor = (value: number) => (value > 0 ? colors.onHeroPositive : value < 0 ? colors.onHeroNegative : colors.onHeroMuted);
  const signed = (value: number) => (value > 0 ? `+${compactVnd(value)}` : compactVnd(value));

  return (
    <View style={styles.panel}>
      <FrostedFill tint={colors.heroFrosted} solidBase={solidBase} radius={theme.radius.lg} />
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
                  day?.heat ? { backgroundColor: withAlpha(colors.onHeroNegative, HEAT_ALPHA[day.heat]) } : null,
                  isToday && styles.today,
                  pressed && styles.pressed
                ]}
                onPress={() => onOpenDay(cell.date)}
              >
                <Text style={styles.dayNumber}>{cell.day}</Text>
                {/* Always there (a no-break space without a net), so every day number sits at the same height. */}
                <Text style={[styles.net, day ? { color: day.heat >= STRONG_HEAT ? colors.onHero : signColor(day.net) } : null]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                  {day && day.net !== 0 ? signed(day.net) : " "}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => {
  const { colors: c, space, radius, typography: type } = t;
  const f = type.fontFamily;
  return {
    panel: { borderRadius: radius.lg, overflow: "hidden", paddingHorizontal: space.xs, paddingTop: space.xs, paddingBottom: space.xs + 2 },
    week: { flexDirection: "row", gap: 2, marginTop: 2 },
    weekday: { flex: 1, textAlign: "center", color: c.onHeroMuted, fontSize: type.size.caption, fontFamily: f.bold, paddingVertical: space.xxs },
    // About 38dp wide on a 360dp phone: the day number, and the net under it.
    cell: { flex: 1, height: 40 },
    day: { alignItems: "center", justifyContent: "center", gap: 1, borderRadius: radius.xs },
    today: { borderWidth: 1.5, borderColor: c.onHero },
    dayNumber: { color: c.onHero, fontSize: type.size.label, fontFamily: f.bold, includeFontPadding: false },
    net: { color: c.onHeroMuted, fontSize: type.size.micro, fontFamily: f.bold, fontVariant: ["lining-nums" as const], includeFontPadding: false, paddingHorizontal: 1 },
    pressed: { opacity: 0.6 }
  };
});
