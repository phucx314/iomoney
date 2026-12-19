/**
 * The bottom tab bar's item widths: each item as wide as its label needs, the selected one with
 * room each side inside its highlight; what is left over shared evenly. Pure, so it can be tested.
 */

export type TabWidthRoom = {
  /** Room each side of the selected label, inside its highlight. */
  selectedPad: number;
  /** Room each side of another label, so neighbours never touch. */
  otherPad: number;
  /** The narrowest an item gets (its icon and a little room). */
  min: number;
  /** The narrowest the selected item gets (its highlight's round ends: at least as wide as tall). */
  selectedMin?: number;
};

/**
 * Widths for items with these label widths, in a row this wide (inside its padding). When every
 * item fits, each one gets the same share of the rest. When they do not, the selected item keeps
 * its room and the others share what is left, the longest labels giving way first (they are cut
 * with an ellipsis); the selected one is cut only when the others are down to `min`.
 */
export function tabItemWidths(inner: number, labels: number[], selected: number, room: TabWidthRoom): number[] {
  const count = labels.length;
  if (count === 0) return [];
  if (!(inner > 0)) return labels.map(() => 0);
  const need = labels.map((width, index) =>
    index === selected ? Math.max(room.min, room.selectedMin ?? 0, width + 2 * room.selectedPad) : Math.max(room.min, width + 2 * room.otherPad)
  );
  const total = need.reduce((sum, width) => sum + width, 0);
  if (total <= inner) {
    const extra = (inner - total) / count;
    return need.map((width) => width + extra);
  }
  const others = need.map((_, index) => index).filter((index) => index !== selected);
  const mine = Math.max(room.min, Math.min(need[selected], inner - others.length * room.min));
  const widths = need.map(() => 0);
  widths[selected] = mine;
  // Share what is left: the shortest keep what they need, the rest an equal part of the remainder.
  let left = Math.max(0, inner - mine);
  const byNeed = [...others].sort((a, b) => need[a] - need[b]);
  byNeed.forEach((index, order) => {
    const share = left / (byNeed.length - order);
    widths[index] = Math.max(Math.min(need[index], share), Math.min(room.min, share));
    left -= widths[index];
  });
  return widths;
}

/** Where the selected item starts in the row (after the items before it), and how wide it is. */
export function tabHighlight(widths: number[], selected: number, inset: number) {
  const x = inset + widths.slice(0, selected).reduce((sum, width) => sum + width, 0);
  return { x, width: widths[selected] ?? 0 };
}
