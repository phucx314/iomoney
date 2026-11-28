import { monthKeyFromDate } from "../data/csv";
import { paletteColor } from "../theme/color";

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatVnd(value: number) {
  const abs = Math.abs(value);
  const formatted = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 6
  }).format(abs);
  if (value < 0) return `-${formatted} VND`;
  return `${formatted} VND`;
}

export function formatSignedVnd(value: number) {
  if (value > 0) return `+${formatVnd(value)}`;
  return formatVnd(value);
}

/** Signed amount without the currency suffix, for places that label the currency once. */
export function formatSignedNumber(value: number) {
  const formatted = new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 }).format(Math.abs(value));
  if (value > 0) return `+${formatted}`;
  if (value < 0) return `-${formatted}`;
  return formatted;
}

export function compactVnd(value: number) {
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000_000) return `${sign}${trim(abs / 1_000_000_000_000)}T`;
  if (abs >= 1_000_000_000) return `${sign}${trim(abs / 1_000_000_000)}B`;
  if (abs >= 1_000_000) return `${sign}${trim(abs / 1_000_000)}M`;
  if (abs >= 1_000) return `${sign}${trim(abs / 1_000)}K`;
  return `${sign}${trim(abs)}`;
}

export function monthLabel(month: string) {
  if (month === "all") return "All time";
  const [year, mm] = month.split("-");
  return `${MONTH_NAMES[Number(mm) - 1] ?? mm} ${year}`;
}

export function dateToMonthLabel(date: string) {
  return monthLabel(monthKeyFromDate(date));
}

/** Stable color for a category, picked from the active theme's category palette. */
export function categoryColor(category: string, palette: string[]) {
  return paletteColor(category, palette);
}

function trim(value: number) {
  return value.toFixed(value >= 10 ? 0 : 1).replace(/\.0$/, "");
}
