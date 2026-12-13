/** Returns `color` with the given opacity. Accepts #RGB, #RRGGBB, #RRGGBBAA and rgb()/rgba(). */
export function withAlpha(color: string, alpha: number) {
  const a = Math.max(0, Math.min(1, alpha));
  if (color.startsWith("#")) {
    let hex = color.slice(1);
    if (hex.length === 3) hex = hex.split("").map((char) => char + char).join("");
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }
  const match = color.match(/rgba?\(([^)]+)\)/);
  if (match) {
    const [r, g, b] = match[1].split(",").map((part) => part.trim());
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }
  return color;
}

function parseColor(color: string): [number, number, number, number] | null {
  if (color.startsWith("#")) {
    let hex = color.slice(1);
    if (hex.length === 3 || hex.length === 4) hex = hex.split("").map((char) => char + char).join("");
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
    return [r, g, b, a];
  }
  const match = color.match(/rgba?\(([^)]+)\)/);
  if (!match) return null;
  const [r, g, b, a] = match[1].split(",").map((part) => Number(part.trim()));
  return [r, g, b, Number.isFinite(a) ? a : 1];
}

function toHex(r: number, g: number, b: number) {
  return `#${[r, g, b].map((part) => Math.round(Math.max(0, Math.min(255, part))).toString(16).padStart(2, "0")).join("")}`;
}

/**
 * Solid color that looks like `color` laid over `base` at `amount` opacity.
 * Use it instead of withAlpha for surfaces, so nothing behind them shows through.
 */
export function mixColor(color: string, base: string, amount: number) {
  const top = parseColor(color);
  const bottom = parseColor(base);
  if (!top || !bottom) return color;
  const t = Math.max(0, Math.min(1, amount));
  return toHex(bottom[0] + (top[0] - bottom[0]) * t, bottom[1] + (top[1] - bottom[1]) * t, bottom[2] + (top[2] - bottom[2]) * t);
}

/** Flattens a translucent color onto `base`, giving the solid color it shows as. */
export function opaqueColor(color: string, base: string) {
  const top = parseColor(color);
  if (!top) return color;
  return mixColor(toHex(top[0], top[1], top[2]), base, top[3]);
}

/**
 * Solid soft tint of `color` for icon chips and tinted cards: what `color` at
 * 12% (20% in dark mode) would look like over `base` (the surface by default).
 */
export function softTint(theme: { dark: boolean; colors: { surface: string } }, color: string, base?: string, strength = 1) {
  return mixColor(color, base ?? theme.colors.surface, (theme.dark ? 0.2 : 0.12) * strength);
}

/** Relative luminance (WCAG) of a solid color (its alpha is not read: flatten it with opaqueColor first). */
function luminance(color: string) {
  const parsed = parseColor(color);
  if (!parsed) return 0;
  const [r, g, b] = parsed.slice(0, 3).map((part) => {
    const c = part / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The WCAG contrast ratio of two solid colors (1..21). */
export function contrastRatio(a: string, b: string) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** Of `light` and `dark`, the text color that reads better on `background`. */
export function readableOn(background: string, light: string, dark: string) {
  return contrastRatio(light, background) >= contrastRatio(dark, background) ? light : dark;
}

/** Picks a stable color for a label from the theme's category palette. */
export function paletteColor(label: string, palette: string[]) {
  let hash = 0;
  for (let i = 0; i < label.length; i += 1) {
    hash = (hash * 31 + label.charCodeAt(i)) >>> 0;
  }
  return palette[hash % palette.length];
}
