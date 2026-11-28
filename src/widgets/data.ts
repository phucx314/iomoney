import { getMonthlySummary, getSetting, listTransactionsForPeriod } from "../data/db";
import { findTheme } from "../theme/registry";
import type { ColorScheme, MascotOutfit, ThemePalette } from "../theme/types";

/** Everything a home-screen widget shows. Loaded straight from the local database. */
export type WidgetData = {
  monthLabel: string;
  net: number;
  income: number;
  expense: number;
  count: number;
  latest: { note: string; amount: number; category: string } | null;
  /** Palettes to draw with: one, or light + dark when the app follows the system. */
  palettes: { light: ThemePalette; dark: ThemePalette | null };
  outfit: MascotOutfit;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function currentMonthKey(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export async function loadWidgetData(): Promise<WidgetData> {
  const month = currentMonthKey();
  const [summary, recent, themeId, mode] = await Promise.all([
    getMonthlySummary(month),
    listTransactionsForPeriod({ mode: "month", month }, 1),
    getSetting("themeId"),
    getSetting("themeMode")
  ]);
  const theme = findTheme(themeId);
  const fixed: ColorScheme | null = mode === "light" || mode === "dark" ? mode : null;
  const now = new Date();
  return {
    monthLabel: `${MONTHS[now.getMonth()]} ${now.getFullYear()}`,
    net: summary.net,
    income: summary.totalInflow,
    expense: summary.expense,
    count: summary.count,
    latest: recent[0] ? { note: recent[0].note, amount: recent[0].amount, category: recent[0].category } : null,
    palettes: fixed ? { light: theme.palettes[fixed], dark: null } : { light: theme.palettes.light, dark: theme.palettes.dark },
    outfit: theme.mascotOutfit ?? "classic"
  };
}
