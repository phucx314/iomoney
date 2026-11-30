import type { ReactNode } from "react";
import { FlexWidget, SvgWidget, TextWidget, type ColorProp } from "react-native-android-widget";
import { t } from "../i18n";
import { compactVnd, formatSignedNumber } from "../shared/format";
import { mixColor } from "../theme/color";
import type { ThemePalette } from "../theme/types";
import type { WidgetData } from "./data";
import { categoryLabel } from "../domain/category";
import { iconSvg, mascotSvg } from "./svg";

/**
 * IOMoney home-screen widgets (Android). One component, four layouts:
 * 2x1, 2x2, 4x1 and 4x2. Colors come from the active theme's hero card.
 */

export type WidgetSize = "2x1" | "2x2" | "4x1" | "4x2";

/** Widget names, as registered in app.json (react-native-android-widget plugin). */
export const WIDGET_SIZES: Record<string, WidgetSize> = {
  IOMoneySmall: "2x1",
  IOMoneySquare: "2x2",
  IOMoneyStrip: "4x1",
  IOMoneyWide: "4x2"
};

export const ADD_URI = "iomoney://add";

const FONT = {
  display: "BricolageGrotesque_800ExtraBold",
  bold: "BricolageGrotesque_700Bold",
  medium: "BricolageGrotesque_500Medium"
};

const c = (color: string) => color as ColorProp;

/** Full amount when it fits the space, compact (2.1B) when not. */
function amount(value: number, maxChars: number) {
  const full = formatSignedNumber(value);
  if (full.length <= maxChars) return full;
  const sign = value > 0 ? "+" : "";
  return `${sign}${compactVnd(value)}`;
}

function signColor(palette: ThemePalette, value: number) {
  const k = palette.colors;
  return value > 0 ? k.onHeroPositive : value < 0 ? k.onHeroNegative : k.onHero;
}

function Mascot({ data, size }: { data: WidgetData; size: number }) {
  return <SvgWidget svg={mascotSvg(data.outfit)} style={{ width: size, height: Math.round(size * 1.17) }} />;
}

function AddButton({ palette, size }: { palette: ThemePalette; size: number }) {
  const k = palette.colors;
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: ADD_URI }}
      accessibilityLabel={t("Add transaction")}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c(k.onHero), alignItems: "center", justifyContent: "center" }}
    >
      <SvgWidget svg={iconSvg("add", k.heroStart, 2.6)} style={{ width: size * 0.55, height: size * 0.55 }} />
    </FlexWidget>
  );
}

/** Income / expense pill on the hero background. */
function FlowChip({ palette, label, value, icon, maxChars }: { palette: ThemePalette; label: string; value: number; icon: "arrow-down-circle" | "arrow-up-circle"; maxChars: number }) {
  const k = palette.colors;
  return (
    <FlexWidget
      style={{
        flex: 1,
        height: "match_parent",
        borderRadius: 14,
        backgroundColor: c(mixColor(k.onHero, mixColor(k.heroStart, k.heroEnd, 0.5), 0.14)),
        paddingHorizontal: 10,
        justifyContent: "center"
      }}
    >
      <FlexWidget style={{ flexDirection: "row", alignItems: "center" }}>
        <SvgWidget svg={iconSvg(icon, k.onHeroMuted, 2)} style={{ width: 12, height: 12, marginRight: 4 }} />
        <TextWidget text={label} style={{ fontSize: 10, fontFamily: FONT.bold, color: c(k.onHeroMuted), letterSpacing: 0.04 }} />
      </FlexWidget>
      <TextWidget text={amount(value, maxChars)} maxLines={1} truncate="END" style={{ fontSize: 14, fontFamily: FONT.display, color: c(signColor(palette, value)) }} />
    </FlexWidget>
  );
}

function Shell({ palette, children, padding = 14, row }: { palette: ThemePalette; children: ReactNode; padding?: number; row?: boolean }) {
  const k = palette.colors;
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: "match_parent",
        width: "match_parent",
        borderRadius: 24,
        backgroundGradient: { from: c(k.heroStart), to: c(k.heroEnd), orientation: "TL_BR" },
        padding,
        flexDirection: row ? "row" : "column",
        alignItems: row ? "center" : undefined
      }}
    >
      {children}
    </FlexWidget>
  );
}

function Small({ data, palette }: { data: WidgetData; palette: ThemePalette }) {
  const k = palette.colors;
  return (
    <Shell palette={palette} padding={10} row>
      <Mascot data={data} size={30} />
      <FlexWidget style={{ flex: 1, marginLeft: 8, justifyContent: "center" }}>
        <TextWidget text={`${t("Net")} · ${data.monthLabel.split(" ")[0]}`} maxLines={1} style={{ fontSize: 10, fontFamily: FONT.bold, color: c(k.onHeroMuted) }} />
        <TextWidget text={amount(data.net, 9)} maxLines={1} style={{ fontSize: 17, fontFamily: FONT.display, color: c(signColor(palette, data.net)) }} />
      </FlexWidget>
    </Shell>
  );
}

function Square({ data, palette }: { data: WidgetData; palette: ThemePalette }) {
  const k = palette.colors;
  return (
    <Shell palette={palette}>
      <FlexWidget style={{ flexDirection: "row", alignItems: "center", width: "match_parent" }}>
        <Mascot data={data} size={30} />
        <FlexWidget style={{ flex: 1 }} />
        <AddButton palette={palette} size={30} />
      </FlexWidget>
      <FlexWidget style={{ flex: 1 }} />
      <TextWidget text={`${t("Net")} · ${data.monthLabel}`} maxLines={1} style={{ fontSize: 11, fontFamily: FONT.bold, color: c(k.onHeroMuted) }} />
      <TextWidget text={amount(data.net, 10)} maxLines={1} style={{ fontSize: 24, fontFamily: FONT.display, color: c(signColor(palette, data.net)) }} />
      <FlexWidget style={{ flexDirection: "row", marginTop: 4 }}>
        <SvgWidget svg={iconSvg("arrow-down-circle", k.onHeroMuted)} style={{ width: 11, height: 11, marginRight: 3 }} />
        <TextWidget text={compactVnd(data.income)} style={{ fontSize: 11, fontFamily: FONT.bold, color: c(k.onHeroPositive) }} />
        <SvgWidget svg={iconSvg("arrow-up-circle", k.onHeroMuted)} style={{ width: 11, height: 11, marginLeft: 8, marginRight: 3 }} />
        <TextWidget text={compactVnd(-data.expense)} style={{ fontSize: 11, fontFamily: FONT.bold, color: c(k.onHeroNegative) }} />
      </FlexWidget>
    </Shell>
  );
}

function Strip({ data, palette }: { data: WidgetData; palette: ThemePalette }) {
  const k = palette.colors;
  return (
    <Shell palette={palette} padding={10} row>
      <Mascot data={data} size={32} />
      <FlexWidget style={{ flex: 1, marginLeft: 10, justifyContent: "center" }}>
        <TextWidget text={`${t("Net")} · ${data.monthLabel}`} maxLines={1} style={{ fontSize: 10, fontFamily: FONT.bold, color: c(k.onHeroMuted) }} />
        <TextWidget text={amount(data.net, 13)} maxLines={1} style={{ fontSize: 19, fontFamily: FONT.display, color: c(signColor(palette, data.net)) }} />
      </FlexWidget>
      <FlexWidget style={{ marginLeft: 8, marginRight: 10, justifyContent: "center", alignItems: "flex-end" }}>
        <TextWidget text={`+${compactVnd(data.income)}`} maxLines={1} style={{ fontSize: 11, fontFamily: FONT.bold, color: c(k.onHeroPositive) }} />
        <TextWidget text={compactVnd(-data.expense)} maxLines={1} style={{ fontSize: 11, fontFamily: FONT.bold, color: c(k.onHeroNegative) }} />
      </FlexWidget>
      <AddButton palette={palette} size={34} />
    </Shell>
  );
}

function Wide({ data, palette, height }: { data: WidgetData; palette: ThemePalette; height: number }) {
  const k = palette.colors;
  const showLatest = height >= 170 && data.latest;
  return (
    <Shell palette={palette}>
      <FlexWidget style={{ flexDirection: "row", alignItems: "center", width: "match_parent" }}>
        <Mascot data={data} size={30} />
        <FlexWidget style={{ flex: 1, marginLeft: 8 }}>
          <TextWidget text="IOMoney" style={{ fontSize: 13, fontFamily: FONT.display, color: c(k.onHero) }} />
          <TextWidget text={`${data.monthLabel} · ${t("{{count}} records", { count: data.count })}`} maxLines={1} style={{ fontSize: 10, fontFamily: FONT.medium, color: c(k.onHeroMuted) }} />
        </FlexWidget>
        <AddButton palette={palette} size={32} />
      </FlexWidget>
      <FlexWidget style={{ flex: 1 }} />
      <TextWidget text={t("Net cashflow / VND")} style={{ fontSize: 11, fontFamily: FONT.bold, color: c(k.onHeroMuted) }} />
      <TextWidget text={amount(data.net, 16)} maxLines={1} style={{ fontSize: 26, fontFamily: FONT.display, color: c(signColor(palette, data.net)) }} />
      <FlexWidget style={{ flexDirection: "row", width: "match_parent", height: 42, marginTop: 6, flexGap: 8 }}>
        <FlowChip palette={palette} label={t("Income").toUpperCase()} value={data.income} icon="arrow-down-circle" maxChars={14} />
        <FlowChip palette={palette} label={t("Expense").toUpperCase()} value={-data.expense} icon="arrow-up-circle" maxChars={14} />
      </FlexWidget>
      {showLatest && data.latest ? (
        <FlexWidget style={{ flexDirection: "row", width: "match_parent", marginTop: 8 }}>
          <FlexWidget style={{ flex: 1, marginRight: 8 }}>
            <TextWidget text={t("Latest: {{text}}", { text: data.latest.note || categoryLabel(data.latest.category) })} maxLines={1} truncate="END" style={{ fontSize: 11, fontFamily: FONT.medium, color: c(k.onHeroMuted) }} />
          </FlexWidget>
          <TextWidget text={amount(data.latest.amount, 12)} maxLines={1} style={{ fontSize: 11, fontFamily: FONT.bold, color: c(signColor(palette, data.latest.amount)) }} />
        </FlexWidget>
      ) : null}
    </Shell>
  );
}

export function IOMoneyWidget({ size, data, palette, height }: { size: WidgetSize; data: WidgetData; palette: ThemePalette; height: number }) {
  if (size === "2x1") return <Small data={data} palette={palette} />;
  if (size === "2x2") return <Square data={data} palette={palette} />;
  if (size === "4x1") return <Strip data={data} palette={palette} />;
  return <Wide data={data} palette={palette} height={height} />;
}

/** Light and (when the app follows the system) dark versions of a widget. */
export function renderIOMoneyWidget(widgetName: string, data: WidgetData, height: number) {
  const size = WIDGET_SIZES[widgetName] ?? "2x2";
  const light = <IOMoneyWidget size={size} data={data} palette={data.palettes.light} height={height} />;
  if (!data.palettes.dark) return light;
  return { light, dark: <IOMoneyWidget size={size} data={data} palette={data.palettes.dark} height={height} /> };
}
