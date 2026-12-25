/**
 * The bottom tab bar: item widths (the selected one wider, the others of one smaller width), and
 * how each label shows in its item. Pure, so it can be tested.
 */

/** How a label shows: whole; cut with faded edges (and scrolled when selected); or not at all. */
export type TabLabelFit = "whole" | "scroll" | "icon";

export type TabSlot = { x: number; width: number };

/**
 * Where each of `count` items in a row this wide (inside `inset`) starts, and how wide it is: the
 * selected one `ratio` times as wide as each of the others, which are all one width. The widths
 * depend only on which item is selected, never on the labels. With none selected, all are equal.
 */
export function tabSlots(inner: number, count: number, selected: number, inset: number, ratio: number): TabSlot[] {
  if (!(count > 0)) return [];
  const wide = selected >= 0 && selected < count;
  const narrow = inner > 0 ? inner / (count - 1 + (wide ? ratio : 1)) : 0;
  let x = inset;
  return Array.from({ length: count }, (_, index) => {
    const width = wide && index === selected ? narrow * ratio : narrow;
    const slot = { x, width };
    x += width;
    return slot;
  });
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
 * Every label's fit, each in its own item's room. Whether the bar shows icons alone does not
 * depend on which item is selected: when any label would show its icon alone in `narrow` (the room
 * of an item that is not selected), every item shows its icon alone, so the bar never mixes icons
 * alone with labelled items, and never changes between the two on a switch.
 */
export function tabLabelFits(labels: number[], rooms: number[], narrow: number, fade: number, fontPx: number, minEm: number): TabLabelFit[] {
  if (labels.some((label) => tabLabelFit(label, narrow, fade, fontPx, minEm) === "icon")) return labels.map(() => "icon");
  return labels.map((label, index) => (tabLabelFit(label, rooms[index] ?? narrow, fade, fontPx, minEm) === "whole" ? "whole" : "scroll"));
}

/** How far a cut label moves to show its end: the label and its fades, less the room. */
export function tabLabelTravel(label: number, room: number, fade: number) {
  return Math.max(0, label + 2 * fade - room);
}
