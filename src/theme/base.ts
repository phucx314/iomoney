import {
  BricolageGrotesque_400Regular,
  BricolageGrotesque_500Medium,
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold
} from "@expo-google-fonts/bricolage-grotesque";
import { Platform } from "react-native";
import { withAlpha } from "./color";
import type { ColorScheme, RadiusTokens, ShadowTokens, SizingTokens, SpaceTokens, ThemePalette, TypographyTokens } from "./types";

/** Shared defaults that individual themes can reuse or override. */

export const bricolageFonts = {
  BricolageGrotesque_400Regular,
  BricolageGrotesque_500Medium,
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold
};

export const baseTypography: TypographyTokens = {
  fontFamily: {
    regular: "BricolageGrotesque_400Regular",
    medium: "BricolageGrotesque_500Medium",
    semiBold: "BricolageGrotesque_600SemiBold",
    bold: "BricolageGrotesque_700Bold",
    extraBold: "BricolageGrotesque_800ExtraBold",
    display: "BricolageGrotesque_800ExtraBold",
    numeric: "BricolageGrotesque_800ExtraBold"
  },
  size: {
    micro: 10,
    caption: 11,
    label: 12,
    body: 14,
    bodyLarge: 15,
    title: 17,
    heading: 20,
    display: 26,
    hero: 32
  },
  letterSpacing: {
    tight: -0.4,
    normal: 0,
    wide: 0.6
  }
};

export const baseSpace: SpaceTokens = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  pageBottom: 112,
  modalBottom: 120
};

export const baseRadius: RadiusTokens = {
  hairline: 3,
  xs: 6,
  sm: 10,
  md: 12,
  lg: 16,
  card: 20,
  xl: 24,
  sheet: 28,
  round: 999
};

export const baseSizing: SizingTokens = {
  iconButton: 42,
  control: 48,
  search: 46,
  tabBase: 64,
  row: 64,
  appHeader: 64,
  secondaryHeader: 60,
  sheetHeader: 58,
  calendarCell: 40
};

export function softShadows(palette: ThemePalette, scheme: ColorScheme): ShadowTokens {
  const color = palette.colors.shadow;
  const dark = scheme === "dark";
  const make = (y: number, blur: number, opacity: number, elevation: number) =>
    Platform.select({
      web: { boxShadow: `0px ${y}px ${blur}px ${withAlpha(color, dark ? opacity * 1.6 : opacity)}` } as object,
      default: {
        shadowColor: color,
        shadowOffset: { width: 0, height: y },
        shadowOpacity: dark ? Math.min(1, opacity * 1.6) : opacity,
        shadowRadius: blur / 2,
        elevation
      }
    }) as ShadowTokens["card"];
  return {
    none: {},
    card: make(4, 16, 0.07, 2),
    raised: make(8, 24, 0.1, 4),
    floating: make(14, 36, 0.16, 10)
  };
}
