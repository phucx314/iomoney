# Tokens

All values come from `src/theme/base.ts` (shared scales) and `src/theme/themes/*.theme.tsx`
(colors, plus the few themes that override shape or type). Units are dp; 1dp = 1 CSS px.
Machine-readable copies: `../tokens.json`, `../tokens.css`. Per-theme color tables:
`theme-colors.md`. Refresh all three with `scripts/gen-tokens.js`.

The rule behind everything: **screens read semantic tokens only**. No hex code, font size or
padding number is written in a component; a new theme only fills the same tables.

## Typography

One family everywhere: **Bricolage Grotesque** (400, 500, 600, 700, 800). Display text and money
amounts use the 800 weight. The luxury theme swaps the 800 role (titles, headings, amounts) to
**Playfair Display 700** and keeps the sans for body text.

| Token | px | Used for |
|---|---|---|
| micro | 10 | Badge digits; tab labels use micro + 1 = 11 |
| caption | 11 | UPPERCASE labels (stat labels, filter labels, hero flow labels), small pills |
| label | 12 | Field labels, row meta lines, hints, pill-button text, section subtitles |
| body | 14 | Body, row titles, button labels, list amounts |
| bodyLarge | 15 | Text inputs, select values, empty-state title, signal-card title, hero flow amounts |
| title | 17 | Sheet/dropdown titles; title + 1 = 18 for section titles, greeting name, metric values |
| heading | 20 | Screen header title, sheet title, card title, amount input, stat values |
| display | 26 | Page modal title uses display - 2 = 24 |
| hero | 32 | The big balance on the overview card |

Odd steps the code uses on purpose: `label + 1` = 13 (segment/chip text, hero chip text, empty
text, signal text), `label - 1` = 11 (row tags).

Weights by role (`fontFamily` in the code):

| Role | Weight | Where |
|---|---|---|
| regular | 400 | Body paragraphs, hints, confirm-dialog message |
| medium | 500 | Inputs, row meta, muted text, detail labels, option text |
| semiBold | 600 | Select value, greeting line, hero label |
| bold | 700 | Row titles, field labels, buttons, chips, pills, tab labels, UPPERCASE labels |
| extraBold / display | 800 | Titles, headings, section titles, sheet titles, initials |
| numeric | 800 | Every money amount and figure, with tabular + lining figures |

Letter spacing: `tight` -0.4 (titles, headings, amounts), `normal` 0, `wide` 0.6 (UPPERCASE
labels). Luxury: tight -0.1, wide 1.2.

Line heights are set where text sits in a fixed row: row title 14/19 (`round(14 * 1.35)`),
row meta 12/16, body 14/20, hint 12/17, empty text 13/18, section title 18/24, screen header
title 20/26, button label 14/18, pill button 12/16. Android font padding is turned off
(`includeFontPadding: false`) so glyphs sit centered; on the web this is the default.

## Spacing scale

| Token | px | Typical use |
|---|---|---|
| xxs | 2 | Hairline gaps (stat value to label) |
| xs | 4 | Icon-to-text in pills, list-card vertical padding, hint margin |
| xs + 2 | 6 | **Field label to its control**, chip icon gap |
| sm | 8 | Button icon gap, chip wrap gap, button stack, section header gap |
| md | 12 | **Gap between fields in a form card**, row vertical padding, row icon gap, button row gap |
| md + 2 | 14 | Input horizontal padding, chip horizontal padding, metric padding |
| lg | 16 | Screen side padding, card padding, gap between cards in a form page |
| xl | 20 | Sheet side padding, hero card padding, dialog padding |
| xxl | 24 | Space above a section header |
| xxxl | 32 | Large separations |
| pageBottom | 112 | Scroll padding under content so the floating tab bar never covers it |
| modalBottom | 120 | Same for full-page modals with a sticky footer |

## Radius

| Token | Base | Classic | Luxury | Used for |
|---|---|---|---|---|
| hairline | 3 | 3 | 2 | Tiny marks |
| xs | 6 | 6 | 4 | Checkbox uses xs + 1 = 7 |
| sm | 10 | 10 | 6 | Small tiles |
| md | 12 | 12 | 8 | Nav-row icon tiles; category icon uses md + 2 = 14 |
| lg | 16 | 12 | 10 | Inputs, selects, stat tiles, filter button, hero flow chips |
| card | 20 | 14 | 12 | Cards, list cards, metric tiles, signal cards |
| xl | 24 | 18 | 14 | Hero card, confirm dialog, dropdown sheet |
| sheet | 28 | 24 | 18 | Bottom-sheet top corners |
| round | 999 | 999 | 999 | Buttons, chips, pills, search, segment track, tab bar, icon buttons |

Buttons are always fully rounded (pill shape). Text inputs are not: they use `lg`.

## Sizing

| Token | px | What |
|---|---|---|
| control | 48 | Button and text-field min height; amount field is control + 8 = 56 |
| iconButton | 42 | Round icon button, back button |
| search | 46 | Search bar height |
| row | 64 | List row base; transaction rows use row + 12 = 76 min height |
| tabBase | 64 | Floating tab bar pill height and the round add button |
| appHeader | 64 | Main tab header (avatar, greeting, actions) |
| secondaryHeader | 60 | Sub-page header with back button; page modal header is 64 |
| sheetHeader | 58 | Bottom sheet / dropdown header |

Other fixed sizes from the components: compact button 38, pill button 32, chip 36, suggestion
chip 34, segment 38, small pill 24, checkbox 24, selection mark 22, avatar 46, category icon 40
(42 in rows and forms), metric icon 34, signal icon 38, confirm icon 48, sheet handle 44 x 5,
progress bar 8, badge dot 18, empty-state art 120.

## Borders and elevation

- Card border: hairline (1 physical pixel) in `border`. Inputs and secondary buttons: 1px in
  `border` / `borderStrong`. Row dividers: 1px `divider`. Sheet footer and header dividers:
  hairline `divider`.
- Focus ring: 3px ring drawn 3px outside the field, `accent` at 24% (42% in dark). Error uses
  `danger`.
- Shadows are soft and tinted with the theme's `shadow` color (not black in light mode):

| Token | CSS equivalent (light) | Android elevation | Used on |
|---|---|---|---|
| card | `0 4px 16px shadow/0.07` | 2 | Cards, primary button, search, active segment, metric tiles |
| raised | `0 8px 24px shadow/0.10` | 4 | Hero (overview) card |
| floating | `0 14px 36px shadow/0.16` | 10 | Tab bar, add button, sheets, dialogs, dropdowns |

  Dark mode multiplies the opacity by 1.6.

## Icons

Own line icon set on a 24 x 24 grid, round caps and joins, no fill (a few dots/fills).
Stroke width comes from the theme: 1.8 (most), 1.9 (beach), 1.5 (luxury). Active tab icon and
small badge glyphs go heavier (2.1 / 2.6).

| Size | Where |
|---|---|
| 11 | Badge glyph on a category icon, row tags |
| 12-15 | Pill icons, hero chip icons, suggestion-chip icon |
| 16 | Search clear, filter icon, metric action |
| 18 | Button icons, chevrons, select carets, search icon, metric icon |
| 20 | Icon buttons (header), nav-row icons, back chevron, signal icon |
| 21 | Tab bar icons |
| 28 | Add (+) in the tab bar |
| ~52% of box | Category glyph in its tinted tile (min 18) |

Category icons may carry a tiny theme flourish (leaf, shell, diamond, sparkle) in
`art.leafLight`. Classic and Tet draw none.

## Semantic color roles

Every theme defines these (exact values: `theme-colors.md`).

| Group | Roles | Meaning |
|---|---|---|
| Canvas | shell, background | App background behind everything |
| Surfaces | surface, surfaceRaised, surfaceSoft, surfaceSunken | Cards; raised cards; inputs and soft tiles; wells |
| Controls | control, controlStrong | Progress track, sheet handle, neutral fills |
| Lines | border, borderStrong, divider | Card/input border; secondary button and checkbox; row dividers |
| Text | text, subtle, muted, placeholder | Primary; secondary body and field labels; meta and hints; placeholders and dots |
| Brand | accent, accentStrong, accentSoft, onAccent | Primary action, focus, active states; soft fills for ghost buttons and chips |
| Highlight | highlight, highlightSoft, onHighlight | Notification badge and attention marks (warm, not the accent) |
| Money | income, incomeSoft, expense, expenseSoft, neutral, neutralSoft | Amount colors and their tints |
| Signals | warning, debtReceivable, debtPayable, danger, dangerText, sync (+ Soft), onSignal | Status, debts, destructive, sync; text on a solid signal |
| Segments | selection, segmentTrack, segmentActive, onSegmentActive | Selected rows; segmented control and active chip |
| Hero | heroStart, heroEnd, onHero, onHeroMuted, heroChip, onHeroPositive, onHeroNegative | Overview gradient card and text on it |
| Tab bar | tabBar, tabBarBorder, tabActive, tabActiveBackground, tabInactive | Floating tab bar |
| Overlays | overlay, confirmOverlay, blurBackdrop, frosted, heroFrosted, floatingSurface, floatingBorder | Scrims, frosted glass, floating chrome |
| Misc | bottomCueStart/End, categoryStroke, shadow | Fade at list bottom, ring around badges, shadow tint |

`categoryPalette` (10 colors) gives each category a stable color: hash the label, pick
`palette[hash % 10]` (`paletteColor` in `src/theme/color.ts`).

### Tints

Icon tiles and tinted cards use a **solid** tint, not transparency: the color mixed over the
surface at 12% (20% in dark). `softTint` in `src/theme/color.ts`. Signal cards use 0.75x for
the card and 2x for its border. Focused fields mix the accent into their background at 6%
(12% dark). Solid tints stop the background art from showing through.

In CSS: `color-mix(in srgb, var(--io-income) var(--io-tint), var(--io-surface))` (`--io-tint` is 12% or 20% per scheme).
