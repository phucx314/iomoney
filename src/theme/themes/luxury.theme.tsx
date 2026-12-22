// Per-weight import, so only this one font file is bundled (the package index pulls in all 18).
import { PlayfairDisplay_700Bold } from "@expo-google-fonts/playfair-display/700Bold";
import { luxuryArtwork } from "../art/luxury";
import { baseSizing, baseSpace, baseTypography, bricolageFonts, softShadows } from "../base";
import type { ThemeDefinition } from "../types";

/**
 * Noir & Gold: ink black and gold on ivory marble. The palette stays narrow on
 * purpose (black, gold, ivory, metal tones for categories, muted signal colors),
 * with gold hairline borders and a black-and-gold active tab.
 * Titles, headings and money amounts are set in Playfair Display (full Vietnamese).
 * Its default figures are old-style, so amount styles ask for lining figures
 * (`fontVariant: "lining-nums"`). Body text stays in the app's sans.
 * Corners are crisper than the other themes.
 */
const luxuryTheme: ThemeDefinition = {
  id: "luxury",
  name: "Noir & Gold",
  description: "Black and gold, marble veins, art deco and elegant serif type.",
  order: 60,
  fonts: { ...bricolageFonts, PlayfairDisplay_700Bold },
  typography: {
    ...baseTypography,
    fontFamily: {
      ...baseTypography.fontFamily,
      extraBold: "PlayfairDisplay_700Bold",
      display: "PlayfairDisplay_700Bold",
      numeric: "PlayfairDisplay_700Bold"
    },
    letterSpacing: { tight: -0.1, normal: 0, wide: 1.2 }
  },
  space: baseSpace,
  radius: { hairline: 2, xs: 4, sm: 6, md: 8, lg: 10, card: 12, xl: 14, sheet: 18, round: 999 },
  sizing: baseSizing,
  shadows: softShadows,
  icon: { strokeWidth: 1.5, leafAccent: true, flourish: "diamond" },
  artwork: luxuryArtwork,
  // A reward: locked in the picker until any gold badge (five challenges of one kind).
  unlockedBy: { kind: "any", tier: "gold" },
  mascotOutfit: "luxury",
  palettes: {
    light: {
      colors: {
        shell: "#F6F3EE",
        background: "#F6F3EE",
        surface: "#FFFEFB",
        surfaceRaised: "#FFFFFF",
        surfaceSoft: "#F4F0E8",
        surfaceSunken: "#E9E4D9",
        control: "#ECE7DC",
        controlStrong: "#D9D1C1",
        border: "#E6D9B8",
        borderStrong: "#C9B37E",
        divider: "#F1EADB",

        text: "#14120F",
        muted: "#75705F",
        subtle: "#3F3B32",
        placeholder: "#A9A291",

        accent: "#1A1814",
        accentStrong: "#000000",
        accentSoft: "#F3EBD6",
        onAccent: "#EBCF85",
        highlight: "#A8822E",
        highlightSoft: "#F4EAD0",
        onHighlight: "#FFFDF9",

        income: "#2E6B4E",
        incomeSoft: "#DDEEE2",
        expense: "#9E2F2A",
        expenseSoft: "#F5DEDB",
        neutral: "#3F3B32",
        neutralSoft: "#ECE7DC",
        warning: "#876122",
        warningSoft: "#F4EAD0",
        debtReceivable: "#A8782A",
        debtReceivableSoft: "#F4EAD0",
        debtPayable: "#34506E",
        debtPayableSoft: "#E1E7EE",
        danger: "#A8322D",
        dangerSoft: "#F5DEDB",
        dangerText: "#7E1F1B",
        sync: "#2E5E8C",
        syncSoft: "#DCE6F0",
        onSignal: "#FFFFFF",

        selection: "#F0E6CC",
        segmentTrack: "#ECE7DC",
        segmentActive: "#1A1814",
        onSegmentActive: "#EBCF85",

        heroStart: "#0E0D0B",
        heroEnd: "#2E2920",
        onHero: "#F7EEDA",
        onHeroMuted: "rgba(247, 238, 218, 0.7)",
        heroChip: "rgba(235, 207, 133, 0.14)",
        onHeroPositive: "#C3DBA8",
        onHeroNegative: "#EBA295",

        tabBar: "rgba(255, 253, 249, 0.97)",
        tabBarBorder: "#E6D9B8",
        tabActive: "#E6C97A",
        tabActiveBackground: "#14120F",
        tabInactive: "#8E8775",

        overlay: "rgba(20, 18, 14, 0.38)",
        confirmOverlay: "rgba(20, 18, 14, 0.46)",
        floatingSurface: "rgba(255, 253, 249, 0.97)",
        floatingBorder: "rgba(190, 170, 120, 0.45)",
        bottomCueStart: "rgba(255, 253, 249, 0)",
        bottomCueEnd: "#FFFDF9",
        categoryStroke: "#FFFDF9",
        shadow: "#2A2418",
        frosted: "rgba(255, 252, 246, 0.55)",
        heroFrosted: "rgba(0, 0, 0, 0.25)",
        blurBackdrop: "rgba(20, 18, 14, 0.2)"
      },
      categoryPalette: ["#A8822E", "#3A352B", "#8A6534", "#B8964F", "#5E584A", "#7A5A2A", "#C2A35E", "#4A4335", "#96793F", "#6F6656"],
      art: {
        leafDeep: "#1A1814",
        leaf: "#B8923A",
        leafLight: "#C9A54A",
        leafPale: "#E9E3D6",
        vein: "#D6CDBA",
        frond: "#E6C97A",
        fern: "#F4EFE4",
        moss: "#8C7A55",
        flower: "#8E2C3B",
        flowerAlt: "#1F6B52",
        flowerCenter: "#F6E7BE",
        stem: "#6E6450",
        pot: "#1A1814",
        potShade: "#3A352B",
        ground: "#ECE6DA",
        backdropOpacity: 0.9,
        heroOpacity: 0.95
      }
    },
    dark: {
      colors: {
        shell: "#0B0A08",
        background: "#0B0A08",
        surface: "#151410",
        surfaceRaised: "#1B1914",
        surfaceSoft: "#1E1C17",
        surfaceSunken: "#100F0C",
        control: "#23211B",
        controlStrong: "#36322A",
        border: "#2E2818",
        borderStrong: "#4A3E22",
        divider: "#201E18",

        text: "#F4ECDA",
        muted: "#A79E88",
        subtle: "#D9CFB8",
        placeholder: "#6E6756",

        accent: "#D9B65E",
        accentStrong: "#EBCF85",
        accentSoft: "#2C2516",
        onAccent: "#17130A",
        highlight: "#E8CF8A",
        highlightSoft: "#2E2817",
        onHighlight: "#17130A",

        income: "#A6CF9E",
        incomeSoft: "#17301F",
        expense: "#E8968C",
        expenseSoft: "#3A1A17",
        neutral: "#D9CFB8",
        neutralSoft: "#23211B",
        warning: "#E6BE5A",
        warningSoft: "#352C14",
        debtReceivable: "#E6BE5A",
        debtReceivableSoft: "#352C14",
        debtPayable: "#9DB4D6",
        debtPayableSoft: "#1C2633",
        danger: "#E8968C",
        dangerSoft: "#3A1A17",
        dangerText: "#FFC1BA",
        sync: "#8FBDF0",
        syncSoft: "#16283D",
        onSignal: "#FFFFFF",

        selection: "#2C2516",
        segmentTrack: "#1E1C17",
        segmentActive: "#D9B65E",
        onSegmentActive: "#17130A",

        heroStart: "#050505",
        heroEnd: "#2A2418",
        onHero: "#F7EEDA",
        onHeroMuted: "rgba(247, 238, 218, 0.7)",
        heroChip: "rgba(217, 182, 94, 0.14)",
        onHeroPositive: "#C3DBA8",
        onHeroNegative: "#EBA295",

        tabBar: "rgba(21, 20, 16, 0.97)",
        tabBarBorder: "#3A3220",
        tabActive: "#14120F",
        tabActiveBackground: "#D9B65E",
        tabInactive: "#8A826E",

        overlay: "rgba(0, 0, 0, 0.68)",
        confirmOverlay: "rgba(0, 0, 0, 0.74)",
        floatingSurface: "rgba(27, 25, 20, 0.97)",
        floatingBorder: "rgba(217, 182, 94, 0.32)",
        bottomCueStart: "rgba(21, 20, 16, 0)",
        bottomCueEnd: "#151410",
        categoryStroke: "#151410",
        shadow: "#000000",
        frosted: "rgba(21, 20, 16, 0.55)",
        heroFrosted: "rgba(247, 238, 218, 0.08)",
        blurBackdrop: "rgba(0, 0, 0, 0.42)"
      },
      categoryPalette: ["#D9B65E", "#EBD9A8", "#B8935A", "#C9B8A0", "#E6C97A", "#A88A5A", "#F3E2B3", "#9C927C", "#CBA968", "#D8CBB0"],
      art: {
        leafDeep: "#0B0A08",
        leaf: "#D9B65E",
        leafLight: "#D9B65E",
        leafPale: "#1B1914",
        vein: "#2C2920",
        frond: "#EBCF85",
        fern: "#2A271F",
        moss: "#8C826C",
        flower: "#C25468",
        flowerAlt: "#3FA37E",
        flowerCenter: "#F3E2B3",
        stem: "#8C826C",
        pot: "#0B0A08",
        potShade: "#2A271F",
        ground: "#24221C",
        backdropOpacity: 1,
        heroOpacity: 0.95
      }
    }
  }
};

export default luxuryTheme;
