# Icons

136 line icons in one family. Files:

| File | What |
|---|---|
| `svg/<name>.svg` | One standalone SVG per icon (stroke 1.8, `currentColor`) |
| `sprite.svg` | All icons as `<symbol id="ds-icon-<name>">`, stroke width left to CSS |
| `icons.json` | Name, group and search tags for every icon |

Browse and search them in `../docs/index.html#icons`. Regenerate from the reference
implementation with `scripts/gen-icons.js` (see the end of this page).

## Drawing rules

Follow these for every new icon so it sits in the same family.

- **Grid**: 24 x 24 viewBox. Keep the drawing inside 2.5-21.5 (about 2.5 safe margin); round
  shapes may touch 2.6, long strokes may reach 2.5 but not the edge.
- **Live area**: the main shape spans about 16-18 units, centered. Circles are drawn at r 8.6
  (17.2 across), squares about 17 x 17 with corner radius 2.4-4.
- **Stroke**: outline only, width 1.8 (the palette may set 1.5-1.9). Round caps and round joins.
  No stroke inside a filled area.
- **Fills**: only for small solid details: dots (r 0.9-1.35), a filled star, eyes. Dots are
  `fill="currentColor"`, never stroked.
- **Corners**: rounded rectangles use rx 0.8 (tiny parts) to 3.2 (large frames). Avoid sharp
  90° outer corners on large shapes.
- **Detail**: two to five strokes per icon. At 18px it must still read; drop anything thinner
  than 1.5 units apart.
- **Perspective**: flat and frontal; no 3D, no shading, no gradients.
- **Optical size**: arrows and chevrons are lighter than objects: a chevron is 12 x 6 units, an
  arrow 14 long with a 12-wide head.
- **Naming**: kebab-case nouns or verbs (`chevron-down`, `trash`, `check-circle`). State variants
  end in `-filled`, `-circle`, `-forever`. Domain-neutral names (`hand-receive`, not "owed to me").

Template for a new icon:

```svg
<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"
     fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
  <!-- outlines: <path d="..."/>, <rect ... rx="2.6"/>, <circle ... r="8.6"/> -->
  <!-- solid dots: <circle cx="12" cy="17" r="1.1" fill="currentColor" stroke="none"/> -->
</svg>
```

## Sizes

| Size | Where |
|---|---|
| 11 | Badge glyphs (stroke 2.6), row tags |
| 12-15 | Status pills, chips, feature-card chips, pill buttons |
| 16 | Search clear, filter icon, small icon buttons |
| 18 | Buttons, chevrons, select carets, search icon, tile icons |
| 20 | Header icon buttons, nav rows, back chevron, callouts |
| 21 | Tab bar (active stroke 2.1) |
| 22 | Inside a 42 icon tile (~52% of the tile) |
| 28 | FAB plus (stroke 2.4) |

Keep the stroke at the palette's width at every size, except: tiny badge glyphs 2.6, the active
tab icon 2.1, the FAB plus 2.4.

## Color

Icons take `currentColor`. Use them in:

- `text` for neutral actions, `muted` for carets and secondary glyphs;
- `accent` on soft accent backgrounds (pill buttons, chips, menu icons);
- the item's color inside an Icon tile, on a 12% (20% dark) solid tint of the same color;
- `onAccent` / `onSignal` / `onHero` on solid colored backgrounds.

Never color an icon to carry meaning on its own; pair it with text or a sign.

## Web

Paste `sprite.svg` once inside `<body>` (or serve it from the same origin), include
`components.css`, then:

```html
<svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-calendar"/></svg>
<svg class="ds-icon ds-icon--18" aria-hidden="true"><use href="#ds-icon-chevron-down"/></svg>
<!-- or a standalone file -->
<img src="icons/svg/calendar.svg" width="24" height="24" alt="">
```

`.ds-icon` sets the size (24 by default, `ds-icon--11` ... `ds-icon--28`) and
`stroke-width: var(--ds-icon-stroke)`. An external sprite (`<use href="sprite.svg#...">`) only
works over http(s) from the same origin, not from `file://`. Icons next to text are decorative:
`aria-hidden="true"`; icon-only buttons get an `aria-label`.

## React Native

Use `react-native-svg` and render the same shapes, or load the SVG files with
`react-native-svg-transformer`:

```tsx
import Svg, { Path, Circle, Rect } from "react-native-svg";

export function Icon({ name, size = 22, color, strokeWidth }: IconProps) {
  const theme = useTheme();
  const g = glyphs[name]; // { d?, fill?, rects?, circles?, dots? } built from icons/svg
  const stroke = color ?? theme.colors.text;
  const width = strokeWidth ?? theme.iconStroke;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {g.fill ? <Path d={g.fill} fill={stroke} /> : null}
      {g.d ? <Path d={g.d} stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" /> : null}
      {g.rects?.map(([x, y, w, h, r], i) => <Rect key={i} x={x} y={y} width={w} height={h} rx={r} stroke={stroke} strokeWidth={width} fill="none" />)}
      {g.circles?.map(([cx, cy, r], i) => <Circle key={i} cx={cx} cy={cy} r={r} stroke={stroke} strokeWidth={width} fill="none" />)}
      {g.dots?.map(([cx, cy, r], i) => <Circle key={i} cx={cx} cy={cy} r={r} fill={stroke} />)}
    </Svg>
  );
}
```

## Groups

`actions`, `navigation`, `status`, `communication`, `data`, `appearance`, then everyday
objects (`everyday`, `food & drink`, `transport`, `home`, `shopping & personal`, `health`,
`leisure & travel`, `people & family`) and `domain: finance` (wallet, card, cash, banknote,
receipt, piggy-bank, landmark, hand-coins, hand-receive, hand-give, pricetag). Use domain
groups only when the product is about that domain.

## Regenerating

```
node skills/house-design-system/scripts/gen-icons.js . skills/house-design-system
```

Run from the IOMoney repo root. It reads `src/shared/icons/glyphs.ts`, drops the app's
decorative leaf flourish on category icons, renames app-specific names (`owed-to-me` →
`hand-receive`, `owed-by-me` → `hand-give`; `icons.json` keeps the original as `source`), and
rewrites `svg/`, `sprite.svg` and `icons.json`. Then run `scripts/build-docs.js` to refresh the
docs page. Group and tag lists live at the top of the script.
