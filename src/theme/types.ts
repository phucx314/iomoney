import type { ComponentType } from "react";
import type { ViewStyle } from "react-native";

export type ColorScheme = "light" | "dark";
export type ThemeModePreference = "system" | "light" | "dark";

/**
 * Semantic colors. Every screen and component reads colors from here only,
 * so a new theme just has to fill this table for light and dark.
 */
export type ThemeColors = {
  shell: string;
  background: string;
  surface: string;
  surfaceRaised: string;
  surfaceSoft: string;
  surfaceSunken: string;
  control: string;
  controlStrong: string;
  border: string;
  borderStrong: string;
  divider: string;

  text: string;
  muted: string;
  subtle: string;
  placeholder: string;

  accent: string;
  accentStrong: string;
  accentSoft: string;
  onAccent: string;
  highlight: string;
  highlightSoft: string;
  onHighlight: string;

  income: string;
  incomeSoft: string;
  expense: string;
  expenseSoft: string;
  neutral: string;
  neutralSoft: string;
  warning: string;
  warningSoft: string;
  debtReceivable: string;
  debtReceivableSoft: string;
  debtPayable: string;
  debtPayableSoft: string;
  danger: string;
  dangerSoft: string;
  dangerText: string;
  sync: string;
  syncSoft: string;
  onSignal: string;

  selection: string;
  segmentTrack: string;
  segmentActive: string;
  onSegmentActive: string;

  heroStart: string;
  heroEnd: string;
  onHero: string;
  onHeroMuted: string;
  heroChip: string;
  /** Positive / negative amounts drawn on the hero gradient. */
  onHeroPositive: string;
  onHeroNegative: string;

  tabBar: string;
  tabBarBorder: string;
  tabActive: string;
  tabActiveBackground: string;
  tabInactive: string;

  overlay: string;
  confirmOverlay: string;
  floatingSurface: string;
  floatingBorder: string;
  bottomCueStart: string;
  bottomCueEnd: string;
  categoryStroke: string;
  shadow: string;

  /** Tint laid over a blurred (frosted glass) surface. */
  frosted: string;
  /** Tint for frosted chips on the hero gradient. */
  heroFrosted: string;
  /** Dim laid over the blurred app while a sheet or dialog is open. */
  blurBackdrop: string;
};

/** Colors used only by decorative artwork (leaves, flowers, ground, ...). */
export type ArtPalette = {
  leafDeep: string;
  leaf: string;
  leafLight: string;
  leafPale: string;
  vein: string;
  frond: string;
  fern: string;
  moss: string;
  flower: string;
  flowerAlt: string;
  flowerCenter: string;
  stem: string;
  pot: string;
  potShade: string;
  ground: string;
  /** Opacity of the full-screen backdrop artwork (0..1). */
  backdropOpacity: number;
  /** Opacity of artwork drawn on the hero card (0..1). */
  heroOpacity: number;
};

export type ThemePalette = {
  colors: ThemeColors;
  /** Rotating palette used for categories and chart segments. */
  categoryPalette: string[];
  art: ArtPalette;
};

export type FontFamilyTokens = {
  regular: string;
  medium: string;
  semiBold: string;
  bold: string;
  extraBold: string;
  display: string;
  /** Money amounts and other figures. Usually the same as `extraBold`. */
  numeric: string;
};

export type TypographyTokens = {
  fontFamily: FontFamilyTokens;
  size: {
    micro: number;
    caption: number;
    label: number;
    body: number;
    bodyLarge: number;
    title: number;
    heading: number;
    display: number;
    hero: number;
  };
  letterSpacing: {
    tight: number;
    normal: number;
    wide: number;
  };
};

export type SpaceTokens = {
  xxs: number;
  xs: number;
  sm: number;
  md: number;
  lg: number;
  xl: number;
  xxl: number;
  xxxl: number;
  pageBottom: number;
  modalBottom: number;
};

export type RadiusTokens = {
  hairline: number;
  xs: number;
  sm: number;
  md: number;
  lg: number;
  card: number;
  xl: number;
  sheet: number;
  round: number;
};

export type SizingTokens = {
  iconButton: number;
  control: number;
  search: number;
  tabBase: number;
  row: number;
  appHeader: number;
  secondaryHeader: number;
  sheetHeader: number;
};

export type ShadowTokens = {
  none: ViewStyle;
  card: ViewStyle;
  raised: ViewStyle;
  floating: ViewStyle;
};

export type EmptyArtVariant = "ledger" | "debts" | "notes" | "notifications" | "planning" | "generic";

export type ArtSizeProps = { width: number; height: number };

/** Size of an animation scene: the whole window, plus the status bar height. */
export type AmbienceSceneProps = ArtSizeProps & { top: number };

/**
 * Optional moving decoration, mounted only while Settings > Theme animations is on
 * (and the phone allows motion). Scenes animate on the UI thread with reanimated.
 */
export type ThemeAmbience = {
  /** Just above the backdrop art, behind the screens: twinkles, clouds. */
  Back?: ComponentType<AmbienceSceneProps>;
  /** Above the screens, below the tab bar, never touchable: small falling or floating things. */
  Front?: ComponentType<AmbienceSceneProps>;
  /** Header art swings gently around `origin` (CSS transform-origin), e.g. a branch hanging from the top-right. */
  headerSway?: { origin: string; degrees: number; duration: number };
};

/**
 * Decorative pieces a theme ships with. Each component reads colors from
 * `useTheme()` itself, so artwork follows light/dark automatically.
 */
export type ThemeArtwork = {
  /** Decoration behind the main app header. */
  HeaderArt: ComponentType<ArtSizeProps>;
  /** Faint full-screen decoration painted behind every screen. */
  BackdropArt: ComponentType<ArtSizeProps>;
  /** Decoration layered on the dashboard overview (hero) card. */
  HeroArt: ComponentType<ArtSizeProps>;
  /** Illustration for empty states. */
  EmptyArt: ComponentType<{ size: number; variant?: EmptyArtVariant }>;
  /** Profile badge shown in the app header. */
  Avatar: ComponentType<{ size: number }>;
  /** Small sprig placed before section titles. */
  SectionOrnament: ComponentType<{ size: number }>;
  /** Decoration behind secondary page headers (back button pages). */
  PageHeaderArt: ComponentType<ArtSizeProps>;
  /** Theme animations (Settings > Theme animations). */
  ambience?: ThemeAmbience;
};

/** Shape of the small accent drawn on category icons. */
export type IconFlourish = "leaf" | "shell" | "diamond" | "sparkle";

export type IconStyleTokens = {
  strokeWidth: number;
  /** When true, category icons get a small flourish in `art.leafLight`. */
  leafAccent: boolean;
  /** The flourish's shape. Defaults to "leaf". */
  flourish?: IconFlourish;
};

/**
 * What Coine, the app mascot, wears in a theme. "classic" is the brand look
 * (green crown); the others add a seasonal hat or prop.
 */
export type MascotOutfit = "classic" | "jungle" | "desert" | "christmas" | "tet" | "beach" | "luxury" | "cosmos";

/** One file in `src/theme/themes/*.theme.tsx` default-exports this. */
export type ThemeDefinition = {
  id: string;
  name: string;
  description: string;
  /** Lower comes first in the theme picker. */
  order?: number;
  /** Extra font assets to load (expo-font map). */
  fonts?: Record<string, number>;
  typography: TypographyTokens;
  space: SpaceTokens;
  radius: RadiusTokens;
  sizing: SizingTokens;
  shadows: (palette: ThemePalette, scheme: ColorScheme) => ShadowTokens;
  icon: IconStyleTokens;
  palettes: Record<ColorScheme, ThemePalette>;
  artwork: ThemeArtwork;
  /** Mascot outfit for this theme. Defaults to "classic". */
  mascotOutfit?: MascotOutfit;
};

/** The resolved tokens for one theme in one color scheme. */
export type ThemeTokens = {
  id: string;
  name: string;
  scheme: ColorScheme;
  dark: boolean;
  colors: ThemeColors;
  categoryPalette: string[];
  art: ArtPalette;
  typography: TypographyTokens;
  space: SpaceTokens;
  radius: RadiusTokens;
  sizing: SizingTokens;
  shadow: ShadowTokens;
  icon: IconStyleTokens;
  artwork: ThemeArtwork;
  mascotOutfit: MascotOutfit;
};
