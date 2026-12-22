/**
 * The bottom tab bar: items of one width, and how each label shows in its item. Pure, so it can be
 * tested.
 */

/** How a label shows: whole; cut with faded edges (and scrolled when selected); or not at all. */
export type TabLabelFit = "whole" | "scroll" | "icon";

/** Where item `index` of `count` equal items in a row this wide (inside `inset`) starts, and its width. */
export function tabSlot(inner: number, count: number, index: number, inset: number) {
  const width = count > 0 && inner > 0 ? inner / count : 0;
  return { x: inset + width * Math.max(0, index), width };
}

/**
 * A label this wide in this much room: whole when it fits. Otherwise it is cut with a fade of
 * `fade` at each end; but when what shows between the fades is under `minEm` of the label's font
 * size (a few letters), the item shows its icon alone.
 */
export function tabLabelFit(label: number, room: number, fade: number, fontPx: number, minEm: number): TabLabelFit {
  if (label <= room) return "whole";
  return room - 2 * fade < minEm * fontPx ? "icon" : "scroll";
}

/**
 * Every label's fit in items with this much room. When one would show its icon alone, they all do,
 * so the bar never mixes icons alone with labelled items.
 */
export function tabLabelFits(labels: number[], room: number, fade: number, fontPx: number, minEm: number): TabLabelFit[] {
  const fits = labels.map((label) => tabLabelFit(label, room, fade, fontPx, minEm));
  return fits.includes("icon") ? fits.map(() => "icon") : fits;
}

/** How far a cut label moves to show its end: the label and its fades, less the room. */
export function tabLabelTravel(label: number, room: number, fade: number) {
  return Math.max(0, label + 2 * fade - room);
}
