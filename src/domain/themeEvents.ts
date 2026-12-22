import { addDaysToKey, daysBetweenKeys } from "./challenges";

/**
 * Event themes (Christmas, Tết, National Day): open to everyone, no challenge needed, from
 * OPEN_BEFORE_DAYS days before the event through its last day. Each challenge (any kind) completed
 * while it is open keeps it EXTEND_DAYS more days after the event, up to MAX_EXTEND_DAYS. Then it
 * locks until next year's window (or for good, for a theme of one year only). Pure; dates are
 * yyyy-mm-dd on the phone's own clock.
 */

export const OPEN_BEFORE_DAYS = 25;
export const EXTEND_DAYS = 7;
export const MAX_EXTEND_DAYS = 28;

/**
 * One event: the day it is (month, day) and how many days later it ends (0: the same day). A
 * `year` makes it that year's only (a theme drawn for one Tết); without it, every year.
 */
export type ThemeEvent = { month: number; day: number; endsAfterDays: number; year?: number };

/** By theme id. An id with no theme (not drawn yet) is simply never asked for. */
export const THEME_EVENTS: Record<string, ThemeEvent> = {
  // Christmas Day, through Boxing Day.
  christmas: { month: 12, day: 25, endsAfterDays: 1 },
  // Lunar New Year's Day 2027 (6 Feb), through the 7th day of the year (12 Feb).
  tet2027: { month: 2, day: 6, endsAfterDays: 6, year: 2027 },
  // Vietnam National Day (2 Sep), through 3 Sep.
  nationalday: { month: 9, day: 2, endsAfterDays: 1 }
};

export function themeEvent(themeId: string): ThemeEvent | null {
  return THEME_EVENTS[themeId] ?? null;
}

const key = (year: number, month: number, day: number) => `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

/** One year's window: opens, the event day, its last day. */
export type EventWindow = { opens: string; event: string; ends: string };

export function eventWindow(event: ThemeEvent, year: number): EventWindow {
  const day = key(year, event.month, event.day);
  return { opens: addDaysToKey(day, -OPEN_BEFORE_DAYS), event: day, ends: addDaysToKey(day, event.endsAfterDays) };
}

/** Extra days after the event: EXTEND_DAYS per challenge completed while it was open, at most MAX_EXTEND_DAYS. */
export function eventExtension(window: EventWindow, completionDays: string[]) {
  const counted = completionDays.filter((day) => day >= window.opens && day <= window.ends).length;
  return Math.min(MAX_EXTEND_DAYS, counted * EXTEND_DAYS);
}

export type EventAccess =
  /** Open: until `until` (included), the event's end plus `extension` days. */
  | { state: "event"; until: string; ends: string; extension: number; daysLeft: number }
  /** Locked: opens on `opens` (null: never again); `afterEvent` when this year's has passed. */
  | { state: "eventLocked"; opens: string | null; afterEvent: boolean };

/**
 * Whether an event theme is open on `today`: inside a window (last year's still counts while its
 * extension runs, e.g. Christmas into January), or when it opens next.
 */
export function eventAccess(event: ThemeEvent, completionDays: string[], today: string): EventAccess {
  const year = Number(today.slice(0, 4));
  const years = event.year !== undefined ? [event.year] : [year - 1, year, year + 1];
  const windows = years.map((item) => eventWindow(event, item));
  for (const window of windows) {
    if (today < window.opens) continue;
    const extension = eventExtension(window, completionDays);
    const until = addDaysToKey(window.ends, extension);
    if (today <= until) return { state: "event", until, ends: window.ends, extension, daysLeft: daysBetweenKeys(today, until) + 1 };
  }
  const next = windows.find((window) => window.opens > today) ?? null;
  const passed = windows.some((window) => window.ends < today && window.event.slice(0, 4) === today.slice(0, 4)) || (event.year !== undefined && !next);
  return { state: "eventLocked", opens: next ? next.opens : null, afterEvent: passed };
}
