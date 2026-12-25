# Palettes, decoration and motion

## What a palette is

A palette is **data**, never a different layout:

1. The same 64 color roles, for light **and** dark (`palettes.md`, `tokens.md`).
2. A 10-color `labelPalette` per scheme.
3. Two decoration opacities (backdrop, feature card).
4. Optionally: icon stroke width, a small flourish drawn on item icons only (leaf, shell,
   diamond or sparkle), a tighter radius scale, a display face and its letter spacing
   (noir-gold shows the furthest a palette should go).

A product may also decide *when* a palette can be picked: always, once earned (a medal), or
only around a date. That is access, not data: the colors stay the same. See "Locked and
time-limited palettes" below.

Spacing, sizing, component anatomy and copy rules are shared by every palette. Switching
palette must never move anything on screen.

Default: **Slate** (neutral slate and teal), hand-tuned. **Every new app makes its own palette
from its brand color** with `scripts/make-palette.js` (below). The reference app's own palettes
(Jungle, Desert, Beach, Cosmos, Noir & Gold, Christmas, Lunar New Year, National Day, Cotton
Candy, Treasure Vault, Zen Garden, Autumn Sky, Lantern Path) are only examples of how far a
palette can go; never pick one for a new app.

## Making a palette from one brand color

Run the script; it implements this recipe and checks contrast:

```
node scripts/make-palette.js #7C3AED --name myapp --out .
```

It writes `palette-myapp.css` (light and dark `[data-palette="myapp"]` blocks: include it after
`tokens.css` and put `data-palette="myapp"` on `<html>`) and `palette-myapp.json` (all roles,
label palette, notes, every contrast check), prints the checks, and exits with 1 if one fails.
The docs page (`docs/index.html`) runs the same code (`scripts/palette-core.js`) live: pick a
brand color there to preview the whole system and copy the CSS.

What the script does, so you can follow or adjust it by hand: it keeps the brand color as the
accent when text on it reads (≥ 4.5:1), otherwise darkens it; a red brand moves the action color
to gold and becomes the highlight; label colors skip hues too close to the accent. The ranges
below are measured from the reference app's first eight palettes (the six added since were
not re-measured, though all six pass the checks); stay inside them.
"Mix X% of A over B" means the solid color A laid over B at X% (CSS `color-mix(in srgb, A X%, B)`).

### Light scheme

| Role | Recipe | Measured range |
|---|---|---|
| accent | The brand color, darkened until `onAccent` on it reaches 4.5:1 | HSL lightness 25-45% |
| accentStrong | A darker step of accent (pressed, strong text links) | |
| onAccent | White or a near-white tinted with the accent hue | contrast 4.6-11.6:1 (one outlier at 3.5) |
| accentSoft | Mix ~15% accent over surface | 9-16% |
| background | Off-white tinted toward the accent (or a warm/cool neutral that suits the brand); mix ~7% accent over white | 3-12%, lightness 92-98% |
| surface | White or a whisper of the background hue | lightness 98-100% |
| surfaceSoft | Mix ~10% accent over surface | 6-14% |
| surfaceSunken / control | One and two steps darker than surfaceSoft, same hue | |
| border | Mix ~14% text over surface | 10-18% |
| borderStrong | Mix ~25% text over surface | 17-36% |
| divider | Mix ~8% text over surface | 4-11% |
| text | Near-black tinted with the hue | contrast on surface 12-18:1 |
| subtle | Mix ~84% text over surface | 74-89% |
| muted | Mix ~65% text over surface | 60-67%; contrast 4.4-5.3:1 |
| placeholder | Mix ~41% text over surface | 38-45% |
| highlight | A second hue clearly different from the accent: warm (orange, coral, gold) in most palettes, blue next to Slate's teal | |
| positive / negative | A green and a red that read at >= 4.5:1 on surface; keep them green and red in every palette | 4.2-6.3:1 |
| warning / info / tertiary | Amber, blue-teal, violet; tuned to sit with the accent | |
| danger | Equal to negative (all but one palette); dangerText a darker step of it | |
| *Soft variants | Mix ~13% of the color over surface (solid) | 10-16% |
| heroStart / heroEnd | The accent darkened and a slightly lighter or hue-shifted step of it; text on it `onHero` near-white | |
| shadow | A very dark color tinted with the hue (never pure black) | |
| overlay / confirmOverlay | That dark tint at ~36%; the confirm scrim a little stronger | overlay 35-38% |
| selection / tabActiveBackground | = accentSoft | |
| segmentActive / tabActive | = accent; onSegmentActive = onAccent | |

If the brand color is itself red, do not make it the accent next to red negatives: move the
action color to a neighbor (gold, deep orange) and keep red for negative and danger, as the
Lunar New Year palette does.

### Dark scheme (its own palette, not an inversion)

| Role | Recipe | Measured range |
|---|---|---|
| background | Near-black tinted with the hue | lightness 4-8% |
| surface / surfaceRaised | One and two steps up | 9-12% / +2-3% |
| accent | Same hue, much lighter and often more saturated | lightness 50-65% (+25 to +35 over light) |
| onAccent | Very dark tint of the accent hue (dark text on the light accent) | contrast 6.5-10:1 |
| accentSoft and *Soft | Mix ~12-17% of the color over surface | lightness 13-16% |
| text | Near-white tinted with the hue | lightness 91-96% |
| muted | Mix ~63% text over surface | 62-67%; contrast 6.6-7:1 |
| positive / negative / status | Lighter, softer versions of the light ones | contrast on surface 9-11:1 |
| shadow | Pure black (opacity x1.6 is applied by the shadow tokens) | |
| overlay | The background hue near-black at ~66% (confirm ~72%) | 66-68% |

### Checks

- `text` on `surface` >= 12:1; `muted` on `surface` >= 4.5:1; `onAccent` on `accent` >= 4.5:1;
  status colors on `surface` >= 4.5:1 (light) and on their own soft tint >= 3.5:1.
- `onHero` on both gradient ends >= 4.5:1 where you can; never below 3.5:1 (its text is large
  and bold). The existing palettes range from 3.5 to 13:1, so check new ones rather than copy.
- Soft tints are opaque colors, so decoration never shows through a tinted surface.
- Positive and negative stay distinguishable for color-blind users through their sign or icon,
  not color alone.

## Decoration (principles)

Decoration is optional. When a product uses it:

| Slot | Where | Rule |
|---|---|---|
| Header art | Behind the main header | Hangs into the top-right corner; never under the greeting or title |
| Page-header art | Behind sub-page headers | Lighter than the header art, in a corner |
| Backdrop | Full screen, behind everything | Faint (decor backdrop opacity, ~0.5-1 on already pale shapes), mostly at the edges |
| Feature-card art | On the gradient card | Clustered at the right or bottom edge so the headline figure on the left stays clear |
| Empty-state scene | Empty states, 120 | A small scene that changes with context |
| Section ornament | Before section titles, 20 | Tiny and quiet |
| Avatar default | Profile badge | Built from the product's motif |

- **Motifs come from the product's own domain**: utensils and herbs for a recipe app, paper
  and pencils for a task app, waves for a travel site. Do not default to leaves or to another
  product's motifs. A neutral product can use only soft circles and rings (as Slate does).
- Decoration carries no information, has no tap targets and ignores pointer events.
- Draw it as vector shapes colored from palette roles (accent, accentSoft, highlight, the label
  palette), so light and dark come for free.
- Keep it to corners and edges; text and figures never sit on busy art. Surfaces over it are
  solid (cards, rows, sheets) or frosted.
- Holiday and national art shows symbols and places (flags, lanterns, flowers, water), never
  people's faces or slogans.

## Motion

- Interface motion is short and plain: a view switch inside a card eases the card's height to
  the new content over 250ms (ease-out cubic) while the new content fades in
  (`motion.switchMs`); a labelled switch folds to icons over 280ms (`motion.foldMs`). Never on
  the first render; with reduced motion, changes happen at once.

- Decorative motion is off by default; the user turns it on.
- Only the feature card's art moves; the backdrop, header and empty-state art stay still.
- Only small loose pieces of the decoration move; the main drawing never moves, and the still
  frame is exactly the drawing (each piece drawn where its motion rests). Pieces travel in the
  gaps between lines of text, never across a figure. The kinds the reference app uses:

| Kind | What moves | Timing in the reference app |
|---|---|---|
| Fall | Flakes, leaves, sprinkles from top to bottom, with a sideways wobble and a slow spin | 12-16 s a trip; wobble 2.6-4.2 s |
| Glide | Clouds, birds, mist across the card | 17-60 s a trip |
| Rise | A balloon or bubble from bottom to top | 30 s |
| Twinkle | Stars, sparkles, glints fade down and back | 1.9-3.2 s each, staggered |
| Turn | A wheel or handle rocks back and forth (±48°) | 2.8 s, alternate pieces the other way |
| Ripple | Rings that grow from 0.3 to full size and fade (ponds, fireworks) | 2.9-6.4 s, rings at staggered phases |
| Light in turn | Lamps go out together, then come back on one by one | step 420-520 ms, all lit 2.4-3.2 s |
| Flutter | A flag waves from its pole (skew ±7°, a slight squeeze) | 1.4 s |

- Every trip's duration is varied a little per piece (seeded, so it is the same each time).
- Stop when the system asks for reduced motion (`prefers-reduced-motion`), when the app is in
  the background, and when its page is not shown: start about 350ms after the page shows (after
  the tab switch), stop 300ms after it hides. Animate transform and opacity only.

## Locked and time-limited palettes

- A palette earned with a medal stays in the picker, locked until it is earned: its swatch dims,
  a lock badge sits on the corner, the hint says how to earn it (Tile, "locked").
- It can be kept by staying active: open for 30 days from the last completion, a `warning`
  hint from 7 days before it locks. When it locks while in use, the app falls back to the
  default palette and says so once (Bottom sheet, "notice").
- A seasonal palette opens 25 days before its date and closes after it; each completion while
  it is open keeps it 7 days longer, up to 28. Before it opens, its hint says when.
- The default palette and at least one more are always open.

## Frosted glass

Floating chrome (tab bar, header icon buttons, feature-card chips) uses a blur tinted with
`frosted` (`heroFrosted` on the feature card). Keep live blur to one or two surfaces per
screen. When blur is off or unsupported, paint the solid color the tint would show over the
surface. Modals blur the screen behind and dim it with `blurBackdrop`; without blur they use
`overlay`.

Reference: IOMoney `src/theme/themes/*` (palettes), `src/theme/art/*`, `src/theme/ambience/*`,
`src/shared/ui/frosted.tsx`.
