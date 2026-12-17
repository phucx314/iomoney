import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { getDailyTotals } from "../../../data/db";
import { CalendarDay, CalendarFlow, calendarToday, DayTotals, HeatTone, MonthCalendar, monthCalendar, monthGrid } from "../../../domain/monthCalendar";
import { t } from "../../../i18n";
import { compactVnd } from "../../../shared/format";
import { PRESSED_OPACITY, QUIET_FILL } from "../../../shared/ui/common";
import { makeStyles, mixColor, opaqueColor, readableOn, useTheme, withAlpha } from "../../../theme";

/**
 * How far a day moves from the tint base (see `base` below) toward its tone's color (income green, spending red), for heat
 * levels 0..4 (0: no tint, the empty-day fill). Not fainter than 0.55: a faint red over a teal or
 * green hero only looks grey-brown.
 */
const HEAT_MIX = [0, 0.55, 0.7, 0.85, 1];
/**
 * The tones' colors: the theme's income and expense color, deepened a little toward the hero's dark
 * end so a day's text stays readable on every level (with readableOn: 3.4:1 or more in every theme).
 */
const TONE_DEPTH = 0.85;

/**
 * The month's days (as `flow` shows them) and totals for the hero's calendar mode, read again
 * whenever `refreshKey` changes. Nothing is read while `active` is false (the hero shows its totals).
 * Changing the flow reads nothing again.
 */
export function useMonthCalendar(month: string, active: boolean, refreshKey: unknown, flow: CalendarFlow): MonthCalendar {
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
  return useMemo(() => monthCalendar(totals.month === month ? totals.days : [], flow), [totals, month, flow]);
}

/**
 * The Dashboard hero's calendar: the month (its own, chosen with the hero's arrows; the Dashboard's
 * period is not used), as the hero's Net / Income / Expense chip picks (`flow`). Net: each day's net
 * below its number, the day green when it gained and red when it lost, stronger by its rank among
 * the month's days of that sign. Income or Expense: only that money, in its color. Tapping a day
 * opens the Ledger on that day and flow.
 */
export function HeroCalendar({
  month,
  calendar,
  flow,
  solidBase,
  onOpenDay,
  masked = false
}: {
  /** "yyyy-mm". */
  month: string;
  /** Built for `flow` (useMonthCalendar). */
  calendar: MonthCalendar;
  flow: CalendarFlow;
  /** The hero's middle color, under the grid. */
  solidBase: string;
  onOpenDay: (date: string, flow: CalendarFlow) => void;
  /** Amounts hidden: no amount under the days and no gain / loss tint, like the hero's own totals. */
  masked?: boolean;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const today = calendarToday();
  // Monday first (the Vietnamese week).
  const weekdays = [t("Mo"), t("Tu"), t("We"), t("Th"), t("Fr"), t("Sa"), t("Su")];
  const weeks = useMemo(() => monthGrid(month), [month]);
  const signColor = (value: number) => (value > 0 ? colors.onHeroPositive : value < 0 ? colors.onHeroNegative : colors.onHeroMuted);
  // Each tone's tints, and the text that reads best on each (the hero's light text, or its dark end).
  // The heat levels start from the hero's frosted tone (the grid once sat on a frosted panel): the tints keep their colors.
  const base = opaqueColor(colors.heroFrosted, solidBase);
  // A day without a tint: the same faint shade as before, but solid, so the hero's art never shows through a day.
  const quiet = opaqueColor(withAlpha(colors.onHero, QUIET_FILL), solidBase);
  const tints = useMemo(() => {
    const levels = (color: string) =>
      HEAT_MIX.map((amount) => {
        const background = mixColor(mixColor(color, colors.heroStart, TONE_DEPTH), base, amount);
        return { background, ink: readableOn(background, colors.onHero, colors.heroStart) };
      });
    return { positive: levels(colors.income), negative: levels(colors.expense) } as Record<Exclude<HeatTone, "neutral">, { background: string; ink: string }[]>;
  }, [colors.income, colors.expense, colors.heroStart, colors.onHero, base]);
  const dayLabel = (date: string, day: CalendarDay) =>
    masked
      ? date
      : flow === "income"
        ? t("{{date}}: income {{amount}}", { date, amount: compactVnd(day.income) })
        : flow === "expense"
          ? t("{{date}}: expense {{amount}}", { date, amount: compactVnd(day.expense) })
          : t("{{date}}: income {{income}}, expense {{expense}}", { date, income: compactVnd(day.income), expense: compactVnd(day.expense) });
  const signed = (value: number) => (value > 0 ? `+${compactVnd(value)}` : compactVnd(value));

  return (
    <View style={styles.grid}>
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
            const tint = !masked && day && day.tone !== "neutral" && day.heat > 0 ? tints[day.tone][day.heat] : null;
            return (
              <Pressable
                key={column}
                accessibilityRole="button"
                accessibilityLabel={day ? dayLabel(cell.date, day) : cell.date}
                style={({ pressed }) => [
                  styles.cell,
                  styles.day,
                  { backgroundColor: tint ? tint.background : quiet },
                  isToday && styles.today,
                  pressed && styles.pressed
                ]}
                onPress={() => onOpenDay(cell.date, flow)}
              >
                <Text style={[styles.dayNumber, tint ? { color: tint.ink } : null]}>{cell.day}</Text>
                {/* Always there (a no-break space without an amount), so every day number sits at the same height. A net of 0 shows "0". */}
                <Text style={[styles.net, day ? { color: tint ? tint.ink : signColor(day.value) } : null]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                  {day && !masked ? signed(day.value) : " "}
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
    /**
     * No panel: the grid sits on the hero, its edges in line with the Net / Income / Expense chips
     * (space.md in from the hero's edge). Days are space.xs apart, across and down.
     */
    grid: { gap: space.xs },
    week: { flexDirection: "row", gap: space.xs },
    weekday: { flex: 1, textAlign: "center", color: c.onHeroMuted, fontSize: type.size.caption, fontFamily: f.bold, paddingVertical: space.xxs },
    // About 40 x 44dp on a 360dp phone: the day number, and the net under it.
    cell: { flex: 1, height: t.sizing.calendarCell },
    // A day of the month: a faint solid fill even without money (set above), so the grid reads as days (the cells around the month stay bare).
    // radius.sm: a day sits space.md in from the hero's edge (radius.xl), so radius.md would nest
    // exactly; one step smaller keeps a 40dp day reading as a square, not a pebble.
    day: { alignItems: "center", justifyContent: "center", gap: space.xxs, borderRadius: radius.sm },
    today: { borderWidth: 1.5, borderColor: c.onHero },
    dayNumber: { color: c.onHero, fontSize: type.size.label, fontFamily: f.bold, includeFontPadding: false },
    net: { color: c.onHeroMuted, fontSize: type.size.micro, fontFamily: f.bold, fontVariant: ["lining-nums" as const], includeFontPadding: false },
    pressed: { opacity: PRESSED_OPACITY }
  };
});
