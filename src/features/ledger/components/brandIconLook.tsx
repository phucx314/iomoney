import { memo, useSyncExternalStore } from "react";
import { Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { BrandIcon, iconForPlan, mergeIcons, monogramLetters } from "../../../domain/brandIcons";
import { contrastRatio, makeStyles, mixColor, paletteColor, softTint, useTheme } from "../../../theme";
import { BUNDLED_BRAND_ICONS } from "./brandIconsBundled";

/**
 * Subscription icons on screen: the bundled brand glyphs plus the downloaded pack (set by the app,
 * setPackIcons), and the tile a plan shows: its brand glyph on a soft tint of the brand colour, or
 * coloured letters when there is no brand (like banks without a logo).
 */

let icons: BrandIcon[] = BUNDLED_BRAND_ICONS;
const listeners = new Set<() => void>();

/** The downloaded pack's icons (null: none yet); they take the place of bundled ones with the same slug. */
export function setPackIcons(pack: BrandIcon[] | null) {
  icons = mergeIcons(BUNDLED_BRAND_ICONS, pack);
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const read = () => icons;

export function useBrandIcons() {
  return useSyncExternalStore(subscribe, read, read);
}

/** The glyph takes this share of the tile. */
const GLYPH_SHARE = 0.56;
/** The glyph needs at least this contrast on its tint (WCAG for graphics). */
const MIN_GLYPH_CONTRAST = 3;
/** Shares of the brand colour tried, mixed into the text colour, until the glyph reads (1: the brand colour itself). */
const BRAND_SHARES = [1, 0.8, 0.6, 0.4, 0.2, 0];

/** The brand colour, moved toward the text colour only as far as it takes to read on the tint. */
function readableGlyph(brand: string, background: string, text: string) {
  for (const share of BRAND_SHARES) {
    const color = share === 1 ? brand : mixColor(brand, text, share);
    if (contrastRatio(color, background) >= MIN_GLYPH_CONTRAST) return color;
  }
  return text;
}
const LETTERS_SHARE = 0.38;

const useStyles = makeStyles((theme) => ({
  tile: { borderRadius: theme.radius.md, alignItems: "center", justifyContent: "center" },
  letters: { fontFamily: theme.typography.fontFamily.extraBold, includeFontPadding: false }
}));

/** A brand's tile, or letters for `name` when `icon` is null. */
export const BrandTile = memo(function BrandTile({ icon, name, size }: { icon: BrandIcon | null; name: string; size: number }) {
  const styles = useStyles();
  const theme = useTheme();
  if (!icon) {
    const color = paletteColor(name || "?", theme.categoryPalette);
    return (
      <View style={[styles.tile, { width: size, height: size, backgroundColor: softTint(theme, color) }]}>
        <Text style={[styles.letters, { color, fontSize: Math.round(size * LETTERS_SHARE) }]}>{monogramLetters(name)}</Text>
      </View>
    );
  }
  const brand = `#${icon.hex}`;
  const background = softTint(theme, brand);
  const glyph = readableGlyph(brand, background, theme.colors.text);
  const glyphSize = Math.round(size * GLYPH_SHARE);
  return (
    <View style={[styles.tile, { width: size, height: size, backgroundColor: background }]} accessibilityLabel={icon.title}>
      <Svg width={glyphSize} height={glyphSize} viewBox="0 0 24 24">
        <Path d={icon.path} fill={glyph} />
      </Svg>
    </View>
  );
});

/** A plan's icon: the chosen brand, letters, or the brand its name or manage link points to. */
export function SubscriptionIcon({ plan, size }: { plan: { name: string; manageUrl?: string; iconSlug?: string }; size: number }) {
  const all = useBrandIcons();
  return <BrandTile icon={iconForPlan(plan, all)} name={plan.name} size={size} />;
}
