// Per-weight import, so only this one font file is bundled (the package index pulls in all 18).
import { PlayfairDisplay_700Bold } from "@expo-google-fonts/playfair-display/700Bold";
import { luxuryArtwork } from "../art/luxury";
import { baseSizing, baseSpace, baseTypography, bricolageFonts, softShadows } from "../base";
import type { ThemeDefinition } from "../types";

/**
 * Noir & Gold: ink black and gold on ivory marble, with jewel tones for categories.
 * Titles and headings are set in Playfair Display (full Vietnamese). Body text and
 * money amounts stay in the app's sans: Playfair's figures are old-style, which
 * makes columns of amounts uneven. Corners are crisper than the other themes.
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
      display: "PlayfairDisplay_700Bold"
    },
    letterSpacing: { tight: -0.1, normal: 0, wide: 1.2 }
  },
  space: baseSpace,
  radius: { hairline: 2, xs: 4, sm: 6, md: 8, lg: 10, card: 12, xl: 14, sheet: 18, round: 999 },
  sizing: baseSizing,
  shadows: softShadows,
  icon: { strokeWidth: 1.5, leafAccent: true, flourish: "diamond" },
  artwork: luxuryArtwork,
  mascotOutfit: "luxury",
  palettes: {
    light: {
      colors: {
        shell: "#F5F2EC",
        background: "#F5F2EC",
        surface: "#FFFDF9",
        surfaceRaised: "#FFFFFF",
        surfaceSoft: "#F0ECE3",
        surfaceSunken: "#E9E4D9",
        control: "#ECE7DC",
        controlStrong: "#D9D1C1",
        border: "#E4DDCF",
        borderStrong: "#CFC4AE",
        divider: "#EEE9DF",

        text: "#1A1814",
        muted: "#75705F",
        subtle: "#3F3B32",
        placeholder: "#A9A291",

        accent: "#1A1814",
        accentStrong: "#000000",
        accentSoft: "#F0E6CC",
        onAccent: "#EBCF85",
        highlight: "#A8822E",
        highlightSoft: "#F4EAD0",
        onHighlight: "#FFFDF9",

        income: "#2F7A4F",
        incomeSoft: "#DDEEE2",
        expense: "#A8322D",
        expenseSoft: "#F5DEDB",
        neutral: "#3F3B32",
        neutralSoft: "#ECE7DC",
        warning: "#A8782A",
        warningSoft: "#F4EAD0",
        debtReceivable: "#A8782A",
        debtReceivableSoft: "#F4EAD0",
        debtPayable: "#5B4A8A",
        debtPayableSoft: "#E7E2F1",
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
        onHeroPositive: "#A9E6B8",
        onHeroNegative: "#FF9F94",

        tabBar: "rgba(255, 253, 249, 0.97)",
        tabBarBorder: "#E0D8C6",
        tabActive: "#1A1814",
        tabActiveBackground: "#F0E6CC",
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
      categoryPalette: ["#A8822E", "#1F6B52", "#8E2C3B", "#2E4E7A", "#5B4A8A", "#9C5B2E", "#3F3B32", "#2F7A70", "#A04560", "#7A6A3A"],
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
        border: "#2A271F",
        borderStrong: "#3D382D",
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

        income: "#8FD6A6",
        incomeSoft: "#17301F",
        expense: "#FF8F86",
        expenseSoft: "#3A1A17",
        neutral: "#D9CFB8",
        neutralSoft: "#23211B",
        warning: "#E6BE5A",
        warningSoft: "#352C14",
        debtReceivable: "#E6BE5A",
        debtReceivableSoft: "#352C14",
        debtPayable: "#BFA8F0",
        debtPayableSoft: "#2A2340",
        danger: "#FF8F86",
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
        onHeroPositive: "#A9E6B8",
        onHeroNegative: "#FF9F94",

        tabBar: "rgba(21, 20, 16, 0.97)",
        tabBarBorder: "#2E2A21",
        tabActive: "#D9B65E",
        tabActiveBackground: "#2C2516",
        tabInactive: "#8A826E",

        overlay: "rgba(0, 0, 0, 0.68)",
        confirmOverlay: "rgba(0, 0, 0, 0.74)",
        floatingSurface: "rgba(27, 25, 20, 0.97)",
        floatingBorder: "rgba(217, 182, 94, 0.28)",
        bottomCueStart: "rgba(21, 20, 16, 0)",
        bottomCueEnd: "#151410",
        categoryStroke: "#151410",
        shadow: "#000000",
        frosted: "rgba(21, 20, 16, 0.55)",
        heroFrosted: "rgba(247, 238, 218, 0.08)",
        blurBackdrop: "rgba(0, 0, 0, 0.42)"
      },
      categoryPalette: ["#D9B65E", "#5FC7A0", "#E07A8A", "#7FA8E8", "#BFA8F0", "#E0A070", "#D9CFB8", "#62C2B6", "#E890B0", "#C8B070"],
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
