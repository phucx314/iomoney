/**
 * The Dashboard's month calendar: a grid of the month's days, each showing its net (or income, or
 * expense) and tinted green or red by how big that is among the month's days. Dates are the ledger's own dd/MM/yyyy strings (the day the row is
 * booked on, no time zone), so a day here is the same day the Ledger's date filter picks.
 */

/** What the Dashboard's hero card shows: the period's totals, or a month as this calendar (its own month, not the period). */
export type DashboardHeroMode = "numbers" | "calendar";

/**
 * One day's income and expense, counted like the Dashboard's totals (getPeriodSummary), with its
 * records (`count`, `uncertain`: not sure of the amount) counted the same way.
 */
export type DayTotals = { date: string; income: number; expense: number; count?: number; uncertain?: number };

/** A place in the grid: a day of the month, or null before its first and after its last day. */
export type CalendarCell = { date: string; day: number } | null;

/** How many tints a day can have (1 = the month's smallest days of its tone, HEAT_LEVELS = the biggest). */
export const HEAT_LEVELS = 4;

const pad = (value: number) => String(value).padStart(2, "0");

/** The number of days in a month (1-12), leap years included. */
export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/**
 * The month ("yyyy-mm") as weeks of seven cells, Monday first (the Vietnamese week), empty cells
 * before the 1st and after the last day so each row is a full week. Four to six weeks.
 */
export function monthGrid(month: string): CalendarCell[][] {
  const [year, mm] = month.split("-").map(Number);
  const days = daysInMonth(year, mm);
  // getDay(): 0 = Sunday. Monday first: Monday 0 ... Sunday 6.
  const leading = (new Date(year, mm - 1, 1).getDay() + 6) % 7;
  const cells: CalendarCell[] = Array.from({ length: leading }, () => null);
  for (let day = 1; day <= days; day += 1) cells.push({ date: `${pad(day)}/${pad(mm)}/${year}`, day });
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: CalendarCell[][] = [];
  for (let index = 0; index < cells.length; index += 7) weeks.push(cells.slice(index, index + 7));
  return weeks;
}

/**
 * How strong each day's tint is (1..HEAT_LEVELS), by its rank among the month's days of that money:
 * the days sorted by amount and cut into HEAT_LEVELS equal shares (level = ceil(rank / n * HEAT_LEVELS),
 * rank 1 the smallest). So one huge day does not leave every other day on the first level. Days with
 * the same amount share the level of the group's highest rank; a single day is the strongest.
 * `amounts` are positive; the levels come back in the same order.
 */
export function rankHeat(amounts: number[]): number[] {
  const n = amounts.length;
  const sorted = [...amounts].sort((a, b) => a - b);
  // The highest rank (1-based) of each amount: its last place in the sorted list.
  const topRank = new Map<number, number>();
  sorted.forEach((amount, index) => topRank.set(amount, index + 1));
  return amounts.map((amount) => Math.min(HEAT_LEVELS, Math.max(1, Math.ceil(((topRank.get(amount) ?? n) / n) * HEAT_LEVELS))));
}

/** "yyyy-mm" moved by `delta` months (-1: the month before). */
export function shiftMonth(month: string, delta: number): string {
  const [year, mm] = month.split("-").map(Number);
  const moved = new Date(year, mm - 1 + delta, 1);
  return `${moved.getFullYear()}-${pad(moved.getMonth() + 1)}`;
}

/** The phone's current month ("yyyy-mm") and today's date (dd/MM/yyyy), on its own clock. */
export function calendarToday(now = new Date()): { month: string; date: string } {
  return {
    month: `${now.getFullYear()}-${pad(now.getMonth() + 1)}`,
    date: `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`
  };
}

/**
 * What the calendar's days show (the hero's Net / Income / Expense chips): "all" both (the net,
 * tinted by spending), "income" or "expense" only that money. The same names as the Ledger's flow,
 * so a day opens the Ledger on what it showed.
 */
export type CalendarFlow = "all" | "income" | "expense";

/** A day's tint color: money in (green), money out (red), or neither (a net of 0: the empty-day fill). */
export type HeatTone = "positive" | "negative" | "neutral";

export type CalendarDay = DayTotals & {
  net: number;
  /** What the day shows for the calendar's flow: the net, the income, or the expense as a negative. */
  value: number;
  /** The sign of `value`: income green, expense red; Net by the sign of the day's net. */
  tone: HeatTone;
  /** 0 (neutral) or 1..HEAT_LEVELS: the day's rank among the month's days of the same tone (rankHeat). */
  heat: number;
};

export type MonthCalendar = {
  /** By date (dd/MM/yyyy); days without money of the flow (all: income or expense) are left out. */
  days: Record<string, CalendarDay>;
  income: number;
  expense: number;
  /** The month's records, as the Dashboard's "N records" counts them. */
  count: number;
  uncertain: number;
};

/** What a day shows for a flow: the income, the expense as a negative, or the net. */
function flowValue(day: DayTotals, flow: CalendarFlow): number {
  if (flow === "income") return day.income;
  if (flow === "expense") return -day.expense;
  return day.income - day.expense;
}

/**
 * The month's days with what they show and their tint, for `flow`, and the month's totals (the
 * hero's chips, the same for every flow). Each tone is ranked on its own (rankHeat by the amount,
 * sign aside): in Net a +21tr day does not make the spending days pale, nor a 11tr day the others.
 */
export function monthCalendar(totals: DayTotals[], flow: CalendarFlow = "all"): MonthCalendar {
  const count = totals.reduce((sum, day) => sum + (day.count ?? 0), 0);
  const uncertain = totals.reduce((sum, day) => sum + (day.uncertain ?? 0), 0);
  const moved = totals.filter((day) => day.income > 0 || day.expense > 0);
  const income = moved.reduce((sum, day) => sum + day.income, 0);
  const expense = moved.reduce((sum, day) => sum + day.expense, 0);
  const kept = moved.filter((day) => (flow === "income" ? day.income > 0 : flow === "expense" ? day.expense > 0 : true));
  const days: MonthCalendar["days"] = {};
  for (const day of kept) {
    const value = flowValue(day, flow);
    days[day.date] = { ...day, net: day.income - day.expense, value, tone: value > 0 ? "positive" : value < 0 ? "negative" : "neutral", heat: 0 };
  }
  for (const tone of ["positive", "negative"] as const) {
    const ranked = Object.values(days).filter((day) => day.tone === tone);
    const levels = rankHeat(ranked.map((day) => Math.abs(day.value)));
    ranked.forEach((day, index) => {
      day.heat = levels[index];
    });
  }
  return { days, income, expense, count, uncertain };
}
