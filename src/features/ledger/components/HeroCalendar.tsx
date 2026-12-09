import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { getDailyTotals } from "../../../data/db";
import { calendarMonthFor, calendarToday, dayInPeriod, DayTotals, monthCalendar, monthGrid } from "../../../domain/monthCalendar";
import { PeriodFilter } from "../../../domain/types";
import { t } from "../../../i18n";
import { compactVnd } from "../../../shared/format";
import { FrostedFill } from "../../../shared/ui/frosted";
import { makeStyles, useTheme, withAlpha } from "../../../theme";

/** The strength of the hero's negative color under a day, for heat levels 0..4 (0: no tint). */
const HEAT_ALPHA = [0, 0.16, 0.28, 0.42, 0.58];
/** From this level the net is drawn in the hero's text color: the +/- colors fade into the tint. */
const STRONG_HEAT = 3;

/**
 * The Dashboard hero's calendar mode: the month of the Dashboard's period (calendarMonthFor; the
 * period is only read, never changed), each day tinted by what was spent (the biggest day the
 * darkest) with its net below the day number. Days outside the period are dimmed and cannot be
 * tapped; tapping a day opens the Ledger on that day. Mounted only in calendar mode, so the month's
 * totals are read only then.
 */
export function HeroCalendar({
  period,
  refreshKey,
  solidBase,
  onOpenDay
}: {
  period: PeriodFilter;
  /** Changes whenever the ledger's data does (the Dashboard's summary): the month is read again. */
  refreshKey: unknown;
  /** The hero's color under the frosted panel (FrostedFill). */
  solidBase: string;
  onOpenDay: (date: string) => void;
}) {
  const styles = useStyles();
  const theme = useTheme();
  const { colors } = theme;
  const today = calendarToday();
  const month = calendarMonthFor(period, today.month);
  // Monday first (the Vietnamese week).
  const weekdays = [t("Mo"), t("Tu"), t("We"), t("Th"), t("Fr"), t("Sa"), t("Su")];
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
  // Only the period's days are counted (and tinted): a range may cover part of the month.
  const calendar = useMemo(() => monthCalendar(totals.filter((day) => dayInPeriod(day.date, period))), [totals, period]);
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
            const inPeriod = dayInPeriod(cell.date, period);
            const day = inPeriod ? calendar.days[cell.date] : undefined;
            const isToday = cell.date === today.date;
            return (
              <Pressable
                key={column}
                disabled={!inPeriod}
                accessibilityRole="button"
                accessibilityState={{ disabled: !inPeriod }}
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
                  !inPeriod && styles.outside,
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
    outside: { opacity: 0.32 },
    dayNumber: { color: c.onHero, fontSize: type.size.label, fontFamily: f.bold, includeFontPadding: false },
    net: { color: c.onHeroMuted, fontSize: type.size.micro, fontFamily: f.bold, fontVariant: ["lining-nums" as const], includeFontPadding: false, paddingHorizontal: 1 },
    pressed: { opacity: 0.6 }
  };
});
