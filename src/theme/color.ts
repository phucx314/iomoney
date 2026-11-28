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

/** Picks a stable color for a label from the theme's category palette. */
export function paletteColor(label: string, palette: string[]) {
  let hash = 0;
  for (let i = 0; i < label.length; i += 1) {
    hash = (hash * 31 + label.charCodeAt(i)) >>> 0;
  }
  return palette[hash % palette.length];
}
