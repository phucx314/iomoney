import { mixColor } from "../../../theme";

/** Readable card colors worked out from a bank's brand colors. */

const WHITE = "#FFFFFF";
export const CARD_INK = "#14161A";

/** 0..255 channels. mixColor normalizes any color format to #rrggbb. */
function rgb(color: string) {
  const hex = mixColor(color, "#000000", 1);
  return [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
}

function luminance(color: string) {
  const [r, g, b] = rgb(color).map((value) => {
    const channel = value / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Mixes `color` toward `toward` until it reaches `target` contrast against `against`. */
function reach(color: string, toward: string, against: string, target: number) {
  let result = mixColor(color, toward, 1);
  for (let keep = 0.95; keep > 0 && contrast(result, against) < target; keep -= 0.05) result = mixColor(color, toward, keep);
  return result;
}

/** The brand color, deep enough to write with on white. */
export function brandTextColor(color: string) {
  return reach(color, "#000000", WHITE, 4.5);
}

/** A card color that `ink` can be read on, changed only when it has to be. */
export function readableUnder(color: string, ink: string) {
  return reach(color, luminance(ink) > 0.4 ? "#000000" : WHITE, ink, 5.5);
}

/**
 * Card colors from a bank's brand color. Most brands take white text once slightly deepened;
 * bright ones (orange, yellow) would turn brown, so they keep their color and take dark text.
 */
export function brandCardColors(color: string, colorAlt: string) {
  const [r, g, b] = rgb(color);
  const orange = r > 200 && b < 80 && g > 70;
  const onDark = !orange && contrast(color, WHITE) >= 2.5;
  const ink = onDark ? WHITE : CARD_INK;
  const start = onDark ? reach(color, "#000000", WHITE, 5.5) : reach(color, WHITE, CARD_INK, 5.2);
  return {
    ink,
    start,
    end: mixColor(start, onDark ? "#000000" : WHITE, onDark ? 0.74 : 0.82),
    // An accent too close to the card (VCB's two greens) would vanish.
    alt: contrast(colorAlt, start) < 1.35 ? mixColor(colorAlt, WHITE, 0.6) : mixColor(colorAlt, WHITE, 1),
    light: WHITE,
    dark: mixColor(start, "#000000", 0.45)
  };
}
