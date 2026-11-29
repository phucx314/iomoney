/**
 * IOMoney's own line icon set, drawn on a 24x24 grid.
 *
 * - `d`: stroked outline path
 * - `fill`: filled path (drawn in the icon color)
 * - `circles` / `dots`: stroked circles / filled dots as [cx, cy, r]
 * - `rects`: stroked rounded rects as [x, y, w, h, r]
 * - `leaf`: where a category icon's leaf flourish sits, as [x, y, rotation]
 */
export type Glyph = {
  d?: string;
  fill?: string;
  circles?: [number, number, number][];
  dots?: [number, number, number][];
  rects?: [number, number, number, number, number][];
  leaf?: [number, number, number];
};

const glyphMap = {
  // Navigation and actions
  add: { d: "M12 5v14M5 12h14" },
  close: { d: "M6.5 6.5l11 11M17.5 6.5l-11 11" },
  check: { d: "M5 12.5l4.5 4.5L19 7" },
  "check-circle": { d: "M8 12.4l2.8 2.8L16.2 9.6", circles: [[12, 12, 8.6]] },
  "check-done": { d: "M2.5 12.5l4 4L14.5 8.5M10.5 15.5l1 1 9-8.5" },
  "chevron-down": { d: "M6 9.5l6 6 6-6" },
  "chevron-up": { d: "M6 14.5l6-6 6 6" },
  "chevron-left": { d: "M14.5 6l-6 6 6 6" },
  "chevron-right": { d: "M9.5 6l6 6-6 6" },
  "arrow-up": { d: "M12 19V5M6 11l6-6 6 6" },
  "arrow-down": { d: "M12 5v14M6 13l6 6 6-6" },
  "arrow-up-circle": { d: "M12 16V8M8.6 11.4L12 8l3.4 3.4", circles: [[12, 12, 8.6]] },
  "arrow-down-circle": { d: "M12 8v8M8.6 12.6L12 16l3.4-3.4", circles: [[12, 12, 8.6]] },
  undo: { d: "M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" },
  refresh: { d: "M19.5 10.5A7.8 7.8 0 0 0 5.7 7M4.5 4v4h4M4.5 13.5A7.8 7.8 0 0 0 18.3 17M19.5 20v-4h-4" },
  search: { d: "M15.8 15.8l4.4 4.4", circles: [[10.8, 10.8, 6.3]] },
  filter: { d: "M4 6.5h16M7 12h10M10 17.5h4" },
  /** Clear the filters: the filter lines with a cross. */
  "filter-reset": { d: "M4 6.5h16M7 12h6.5M10 17.5h3M16 13l4.5 4.5M20.5 13L16 17.5" },
  /** Money coming to me (people owe me): an open hand, a coin and an arrow pointing in. */
  "owed-to-me": { d: "M2.6 15.6l5.8 5.8M4.5 17.5l3.9-3.8c.4-.4 1-.6 1.6-.6h3.3a1.8 1.8 0 0 1 0 3.6h-2.4M6.6 19.6l1.5-1.3c.4-.3.9-.5 1.4-.5h4.3c1 0 1.9-.4 2.6-1.1l4.1-4a1.8 1.8 0 0 0-2.5-2.6l-3.7 3.3M7.6 2.6v5.6M5.4 6l2.2 2.2L9.8 6", circles: [[15.2, 5.8, 3.2]] },
  /** Money I owe: an open hand, a coin and an arrow pointing out. */
  "owed-by-me": { d: "M2.6 15.6l5.8 5.8M4.5 17.5l3.9-3.8c.4-.4 1-.6 1.6-.6h3.3a1.8 1.8 0 0 1 0 3.6h-2.4M6.6 19.6l1.5-1.3c.4-.3.9-.5 1.4-.5h4.3c1 0 1.9-.4 2.6-1.1l4.1-4a1.8 1.8 0 0 0-2.5-2.6l-3.7 3.3M7.6 8.2V2.6M5.4 4.8l2.2-2.2 2.2 2.2", circles: [[15.2, 5.8, 3.2]] },
  calendar: { d: "M3.5 10h17M8 3.2v3.6M16 3.2v3.6", rects: [[3.5, 5, 17, 15.5, 3.2]], dots: [[8, 14, 1], [12, 14, 1], [16, 14, 1]] },
  calculator: {
    rects: [[5, 2.8, 14, 18.4, 3], [8, 5.8, 8, 3.8, 1]],
    dots: [[9, 13.2, 1], [12, 13.2, 1], [15, 13.2, 1], [9, 17, 1], [12, 17, 1], [15, 17, 1]]
  },
  backspace: { d: "M9 5h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6-7zM12 9.5l5 5M17 9.5l-5 5" },
  bell: { d: "M6 14.7V9.5a6 6 0 0 1 12 0v5.2l1.5 1.8h-15zM10 19.2a2 2 0 0 0 4 0" },
  settings: { d: "M4 7h8.5M17.5 7H20M4 17h3M11.5 17H20", circles: [[15, 7, 2.3], [9, 17, 2.3]] },
  edit: { d: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" },
  trash: { d: "M4 7h16M10 7V4.5h4V7M6 7l1 13h10l1-13M10 11v5M14 11v5" },
  "trash-forever": { d: "M4 7h16M10 7V4.5h4V7M6 7l1 13h10l1-13M10 11.2l4 4.8M14 11.2l-4 4.8" },
  save: { d: "M5 4h11l3 3v13H5zM8 4v4.5h7V4M8 20v-6h8v6" },
  lock: { d: "M8 10.5V8a4 4 0 0 1 8 0v2.5", rects: [[5, 10.5, 14, 10, 2.6]], dots: [[12, 15.5, 1.2]] },
  star: { d: "M12 3.8l2.5 5.2 5.6.8-4.1 3.9 1 5.6-5-2.7-5 2.7 1-5.6-4.1-3.9 5.6-.8z" },
  "star-filled": { fill: "M12 3.8l2.5 5.2 5.6.8-4.1 3.9 1 5.6-5-2.7-5 2.7 1-5.6-4.1-3.9 5.6-.8z" },
  minus: { d: "M5 12h14" },
  "minus-circle": { d: "M8 12h8", circles: [[12, 12, 8.6]] },
  "add-circle": { d: "M12 8v8M8 12h8", circles: [[12, 12, 8.6]] },
  info: { d: "M12 11v5", circles: [[12, 12, 8.6]], dots: [[12, 8, 1.1]] },
  help: { d: "M9.6 9.6a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1.1.8-1.1 1.5v.4", circles: [[12, 12, 8.6]], dots: [[12, 16.6, 1.1]] },
  warning: { d: "M12 4.2l8.8 15.3H3.2zM12 10v4.2", dots: [[12, 16.8, 1.1]] },
  alert: { d: "M12 7.6v5.4", circles: [[12, 12, 8.6]], dots: [[12, 16.2, 1.1]] },
  copy: { d: "M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2", rects: [[8, 8, 12, 12, 2.5]] },
  share: { d: "M12 15V4M8 8l4-4 4 4M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" },
  open: { d: "M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" },
  download: { d: "M12 4v11M7 10l5 5 5-5M5 20h14" },
  upload: { d: "M12 15V4M7 9l5-5 5 5M5 20h14" },
  swap: { d: "M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4" },
  more: { dots: [[6, 12, 1.7], [12, 12, 1.7], [18, 12, 1.7]] },
  folder: { d: "M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2zM9 13h6M12 10v6" },
  play: { d: "M8 5.5v13l10-6.5z" },
  pause: { d: "M9 5.5v13M15 5.5v13" },
  wallet: { d: "M6 6.5l9.5-3 1.2 3M16 13h2", rects: [[3.5, 6.5, 17, 13, 3]] },
  person: { d: "M5 20a7 7 0 0 1 14 0", circles: [[12, 8, 3.6]] },
  image: {
    d: "M6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-11A2.5 2.5 0 0 1 6.5 4zM4.5 16.5l4.5-4.5 4 4 2.5-2.5 4 4",
    circles: [[15.3, 8.8, 1.6]]
  },
  organization: { d: "M3.5 20h17M6 20V4.5h8.5V20M14.5 9H18v11M9 8h2.5M9 11.5h2.5M9 15h2.5" },
  people: { d: "M3.5 19.5a5.5 5.5 0 0 1 11 0M15.2 14a5 5 0 0 1 5.3 5.5", circles: [[9, 8.5, 3.2], [16.5, 9.2, 2.6]] },
  receipt: { d: "M6 3.5h12v17l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3-2 1.3zM9 8h6M9 11.5h6M9 15h3.5" },
  list: { d: "M9 6h11M9 12h11M9 18h11", dots: [[4.6, 6, 1.3], [4.6, 12, 1.3], [4.6, 18, 1.3]] },
  grid: { rects: [[3.8, 3.8, 7, 7, 2.2], [13.2, 3.8, 7, 7, 2.2], [3.8, 13.2, 7, 7, 2.2], [13.2, 13.2, 7, 7, 2.2]] },
  sprout: { d: "M12 21v-8.5M12 12.5C12 8.6 9 6 4.5 6c0 4 3 6.5 7.5 6.5zM12 10.6c0-4 2.7-6.8 7.5-6.8 0 4.6-2.7 6.8-7.5 6.8z" },
  sparkles: { d: "M11 3.5l1.8 5.2L18 10.5l-5.2 1.8L11 17.5l-1.8-5.2L4 10.5l5.2-1.8zM18.5 15l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" },
  "trending-up": { d: "M3 17l6-6 4 4 8-8M15 7h6v6" },
  "trending-down": { d: "M3 7l6 6 4-4 8 8M15 17h6v-6" },
  pulse: { d: "M3 12h4l2.5-6 5 12 2.5-6H21" },
  "chart-bar": { d: "M5 20v-8M10 20V5M15 20v-6M20 20V9M3 20.5h18" },
  "chart-pie": { d: "M11 4.1A8.4 8.4 0 1 0 19.9 13H11zM14 3.2a8 8 0 0 1 6.8 6.8H14z" },
  analytics: { d: "M4 19.5h16M5 15l4-5 4 3 6-7", dots: [[9, 10, 1.3], [13, 13, 1.3], [19, 6, 1.3]] },
  speedometer: { d: "M4.6 17.5a8.5 8.5 0 1 1 14.8 0M12 13.3l3.8-3.8", dots: [[12, 13.3, 1.4]] },
  trophy: { d: "M8 4h8v5a4 4 0 0 1-8 0zM8 6H5.2a3 3 0 0 0 3 4M16 6h2.8a3 3 0 0 1-3 4M12 13v4M8.5 20.5h7M10 17h4" },
  document: { d: "M6 3.5h8l4 4v13H6zM14 3.5V8h4M9 12h6M9 15.5h6" },
  leaf: { d: "M5 19C5 10 10.5 5 20 5c0 9-5 14.5-14 14.5M5 19.5c3-4.2 6.2-7.2 10.4-9.4" },
  sun: {
    d: "M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4",
    circles: [[12, 12, 4.2]]
  },
  moon: { d: "M19.5 14.6A7.6 7.6 0 0 1 9.4 4.5a7.9 7.9 0 1 0 10.1 10.1z" },
  contrast: { circles: [[12, 12, 8.4]], fill: "M12 3.6a8.4 8.4 0 0 1 0 16.8z" },
  palette: {
    d: "M12 3.5a8.5 8.5 0 0 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.3-1.2-1.6-1.2-2.8 0-1 .8-1.6 1.8-1.6H17a3.5 3.5 0 0 0 3.5-3.5C20.5 6.9 16.7 3.5 12 3.5z",
    dots: [[7.6, 11.2, 1.2], [9.6, 7.6, 1.2], [14.2, 7.2, 1.2]]
  },

  // Category icons (ids kept compatible with stored category metadata)
  restaurant: { d: "M3.8 12.5h16.4a8.2 8.2 0 0 1-16.4 0zM8 20.5h8M14.5 3l-2.6 7M19 4.2l-4.8 5.8", leaf: [8, 10.5, -38] },
  cafe: { d: "M5 9.5h11v4.5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 11h1.4a2.6 2.6 0 0 1 0 5.2H16M4 21h13", leaf: [10.5, 7.6, 16] },
  car: { d: "M4 16.5v-4l2.2-5.2A2 2 0 0 1 8 6h8a2 2 0 0 1 1.8 1.3L20 12.5v4M4 12.5h16M4 16.5h16", circles: [[7.6, 17.6, 1.8], [16.4, 17.6, 1.8]], leaf: [20.5, 5.8, 28] },
  home: { d: "M3.8 11.2L12 4.6l8.2 6.6M6 9.6V20h12V9.6M10 20v-5h4v5", leaf: [17.2, 5.2, 24] },
  flash: { d: "M13 3L5.2 13.6h6L10.2 21l8.6-11h-6z", leaf: [19, 15.5, 30] },
  cart: { d: "M3 4h2.6l2.2 11h10.4l2-8H7", circles: [[9.2, 19.4, 1.4], [16.8, 19.4, 1.4]], leaf: [13.4, 6.5, 0] },
  medical: { d: "M9.6 4h4.8v5.6H20v4.8h-5.6V20H9.6v-5.6H4V9.6h5.6z", leaf: [19.5, 5, 30] },
  school: { d: "M2.5 9L12 4.5 21.5 9 12 13.5zM6.5 11v5c0 1.6 2.5 3 5.5 3s5.5-1.4 5.5-3v-5M21.5 9v5", leaf: [21.5, 19.5, 18] },
  cash: { d: "M6.5 9.5v5M17.5 9.5v5", rects: [[3, 6.5, 18, 11, 2.6]], circles: [[12, 12, 2.6]], leaf: [20, 5.5, 32] },
  gift: {
    d: "M5.5 13v7h13v-7M12 9v11M12 9c-1.6-3.6-5.6-4.1-5.6-1.6 0 1.6 3 1.6 5.6 1.6zM12 9c1.6-3.6 5.6-4.1 5.6-1.6 0 1.6-3 1.6-5.6 1.6z",
    rects: [[4, 9, 16, 4, 1]],
    leaf: [19.8, 19.5, 30]
  },
  "refresh-circle": { d: "M15.7 9.4A4.6 4.6 0 1 0 16.3 13.6M15.7 6.6v2.9h-2.9", circles: [[12, 12, 8.6]], leaf: [20.2, 4.6, 34] },
  "game-controller": {
    d: "M7 8h10a4 4 0 0 1 4 4.5l-.6 3.5a2.4 2.4 0 0 1-4.2 1L14.5 15h-5l-1.7 2a2.4 2.4 0 0 1-4.2-1L3 12.5A4 4 0 0 1 7 8zM7.6 10.8v3.2M6 12.4h3.2",
    dots: [[15.6, 11.4, 1.1], [17.6, 13.4, 1.1]],
    leaf: [12, 6.6, 0]
  },
  airplane: { d: "M21 15.5l-8-4.5V5.5a1.5 1.5 0 0 0-3 0V11l-8 4.5V17l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-4.5l8 2.5z", leaf: [19, 7, 30] },
  card: { d: "M3 10h18M6.5 15h4", rects: [[3, 5.5, 18, 13, 2.6]], leaf: [19.5, 4.4, 30] },
  briefcase: { d: "M9 7.5V5.6A1.6 1.6 0 0 1 10.6 4h2.8A1.6 1.6 0 0 1 15 5.6v1.9M3.5 12.5h17", rects: [[3.5, 7.5, 17, 12, 2.6]], leaf: [20.5, 6.4, 30] },
  pricetag: { d: "M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3-8.8 8.8z", circles: [[8, 8, 1.5]], leaf: [19, 18.6, 34] }
} satisfies Record<string, Glyph>;

export type IconName = keyof typeof glyphMap;

export const glyphs: Record<IconName, Glyph> = glyphMap;

export function isIconName(value: string): value is IconName {
  return Object.prototype.hasOwnProperty.call(glyphMap, value);
}
