/**
 * Room for Vietnamese marks around a tight line box. Pure numbers, so they can be tested.
 *
 * With includeFontPadding off, Android centres a Text's line box on the font's ascent and
 * descent and clips whatever is drawn past the Text's own edges. Vietnamese marks go past both:
 * in the app's font (Bricolage Grotesque, ascent 0.93em, descent 0.27em) "ể" reaches 1.02em,
 * "Ể" / "Ẩ" 1.16em in ExtraBold, and the dot below "ỵ" 0.39em down. Playfair (luxury) stays inside these.
 */

/** How far marks reach past the ascent (stacked marks on capitals) and past the descent (dot below), in em. */
export const MARK_ABOVE = 0.23;
export const MARK_BELOW = 0.13;
/** The font's own line (ascent + descent), in em: the box a Text has without a lineHeight. */
export const NATURAL_LINE = 1.2;

/**
 * Padding that gives the marks room inside the Text, and the negative margins that take it back,
 * so the layout stays as it was. A lineHeight taller than the font's own line already gives some
 * room each side. `scale`: the system font scale (sizes and lineHeights grow with it, dp padding
 * does not); `margin`: margins the style has of its own, kept.
 */
export function markRoomFor(fontSize: number, lineHeight: number | undefined, scale: number, margin: { top?: number; bottom?: number } = {}) {
  const lead = lineHeight ? Math.max(0, lineHeight - fontSize * NATURAL_LINE) / 2 : 0;
  const top = Math.ceil(Math.max(0, fontSize * MARK_ABOVE - lead) * scale);
  const bottom = Math.ceil(Math.max(0, fontSize * MARK_BELOW - lead) * scale);
  return { paddingTop: top, paddingBottom: bottom, marginTop: (margin.top ?? 0) - top, marginBottom: (margin.bottom ?? 0) - bottom };
}
