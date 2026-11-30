import { ExtensionStorage } from "@bacons/apple-targets";
import { Platform } from "react-native";
import { requestWidgetUpdate, type WidgetTaskHandlerProps } from "react-native-android-widget";
import { initDb } from "../data/db";
import { loadSavedLanguage } from "../i18n";
import { compactVnd, formatSignedNumber } from "../shared/format";
import type { ThemePalette } from "../theme/types";
import { loadWidgetData, type WidgetData } from "./data";
import { categoryLabel } from "../domain/category";
import { renderIOMoneyWidget, WIDGET_SIZES } from "./IOMoneyWidget";

export { ADD_URI } from "./IOMoneyWidget";

/** Must match app.json (ios.entitlements) and targets/widget/IOMoneyWidget.swift. */
const IOS_APP_GROUP = "group.com.local.iomoney";

/**
 * Runs in the background when the Android launcher adds, resizes or refreshes
 * one of the widgets (registered in index.ts). It reads the local database directly.
 */
export async function widgetTaskHandler({ widgetInfo, widgetAction, renderWidget }: WidgetTaskHandlerProps) {
  if (widgetAction === "WIDGET_DELETED" || widgetAction === "WIDGET_CLICK") return;
  await initDb();
  await loadSavedLanguage();
  const data = await loadWidgetData();
  renderWidget(renderIOMoneyWidget(widgetInfo.widgetName, data, widgetInfo.height));
}

/** "#RRGGBB" / "rgba(r, g, b, a)" to "#RRGGBBAA" for SwiftUI. */
function hex8(color: string) {
  const match = color.match(/rgba?\(([^)]+)\)/);
  if (!match) return color;
  const [r, g, b, a = "1"] = match[1].split(",").map((part) => part.trim());
  const part = (value: number) => Math.round(Math.max(0, Math.min(255, value))).toString(16).padStart(2, "0");
  return `#${part(Number(r))}${part(Number(g))}${part(Number(b))}${part(Number(a) * 255)}`;
}

function iosPalette(palette: ThemePalette) {
  const k = palette.colors;
  return {
    heroStart: hex8(k.heroStart),
    heroEnd: hex8(k.heroEnd),
    onHero: hex8(k.onHero),
    onHeroMuted: hex8(k.onHeroMuted),
    positive: hex8(k.onHeroPositive),
    negative: hex8(k.onHeroNegative)
  };
}

function signedCompact(value: number) {
  return `${value > 0 ? "+" : ""}${compactVnd(value)}`;
}

/** The JSON the iOS widget decodes (WidgetPayload in IOMoneyWidget.swift). */
function iosPayload(data: WidgetData) {
  return JSON.stringify({
    monthLabel: data.monthLabel,
    count: data.count,
    net: data.net,
    netFull: formatSignedNumber(data.net),
    netCompact: signedCompact(data.net),
    incomeCompact: signedCompact(data.income),
    expenseCompact: signedCompact(-data.expense),
    latest: data.latest ? data.latest.note || categoryLabel(data.latest.category) : null,
    latestAmount: data.latest ? formatSignedNumber(data.latest.amount) : null,
    latestSign: data.latest ? Math.sign(data.latest.amount) : null,
    light: iosPalette(data.palettes.light),
    dark: data.palettes.dark ? iosPalette(data.palettes.dark) : null
  });
}

/** Redraws every placed widget. Call after data or theme changes. */
export async function refreshWidgets() {
  try {
    if (Platform.OS === "ios") {
      const data = await loadWidgetData();
      new ExtensionStorage(IOS_APP_GROUP).set("widget", iosPayload(data));
      ExtensionStorage.reloadWidget();
      return;
    }
    if (Platform.OS !== "android") return;
    const data = await loadWidgetData();
    await Promise.all(
      Object.keys(WIDGET_SIZES).map((widgetName) =>
        requestWidgetUpdate({ widgetName, renderWidget: (info) => renderIOMoneyWidget(widgetName, data, info.height) })
      )
    );
  } catch {
    // Widgets are a nicety: never let a refresh failure reach the app.
  }
}
