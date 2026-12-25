# Tokens

Units are dp; 1dp = 1 CSS px. Machine-readable copies: `../tokens.json`, `../tokens.css`.
Exact colors per palette: `palettes.md`.

The rule behind everything: **components read semantic tokens only**. No hex code, font size
or padding number is written in a component; a new palette only fills the same tables.

## Typography

One family everywhere: **Bricolage Grotesque** (400, 500, 600, 700, 800). Display text and key
figures use 800. A palette may swap the display role for a serif (noir-gold uses Playfair
Display 700 for titles, headings and figures, with lining figures forced) and keep the sans for
body text.

| Token | px | Used for |
|---|---|---|
| micro | 10 | Badge digits; tab labels use micro + 1 = 11 |
| caption | 11 | UPPERCASE caption labels (stat labels, filter labels, feature-card sub-labels), small pills |
| label | 12 | Field labels, row meta lines, hints, pill-button text, section subtitles |
| body | 14 | Body, row titles, button labels, row figures |
| bodyLarge | 15 | Text inputs, select values, empty-state title, signal-card title, feature-card sub-figures |
| title | 17 | Sheet and dropdown titles; title + 1 = 18 for section titles, greeting name, tile figures |
| heading | 20 | Screen header title, sheet title, card title, large figure inputs, stat values |
| display | 26 | Page-modal title uses display - 2 = 24 |
| hero | 32 | The main figure on the feature card |

Deliberate in-between steps: `label + 1` = 13 (segment and chip text, chip text on the feature
card, empty-state text, signal text), `label - 1` = 11 (row tags).

Weights by role:

| Role | Weight | Where |
|---|---|---|
| regular | 400 | Paragraphs, hints, dialog message |
| medium | 500 | Inputs, row meta, muted text, detail labels, option text |
| semiBold | 600 | Select value, greeting line, feature-card label |
| bold | 700 | Row titles, field labels, buttons, chips, pills, tab labels, UPPERCASE labels |
| extraBold / display | 800 | Titles, headings, section titles, sheet titles, initials |
| figures | 800 | Every key figure, with tabular + lining numerals |

Letter spacing: `tight` -0.4 (titles, headings, figures), `normal` 0, `wide` 0.6 (UPPERCASE
labels). Noir-gold: tight -0.1, wide 1.2.

Line heights where text sits in a fixed row: row title 14/19 (`round(14 * 1.35)`), row meta
12/16, body 14/20, hint 12/17, empty text 13/18, section title 18/24, screen header title
20/26, button label 14/18, pill button 12/16, tab label 11/14. On Android, turn off extra font
padding so glyphs center; on the web this is the default.

**Room for marks.** A fixed line box with the font padding off crops stacked diacritics
(Vietnamese "Ể", the dot under "ỵ"). Give such text padding inside it and take it back with
negative margins, so the layout stays where it was:

- marks need 0.23 em above and 0.13 em below a natural line of 1.2 em;
- `lead = max(0, lineHeight - 1.2 * fontSize) / 2` (0 without a line height);
- `paddingTop = ceil(max(0, 0.23 * fontSize - lead) * fontScale)`,
  `paddingBottom = ceil(max(0, 0.13 * fontSize - lead) * fontScale)`;
- `marginTop = ownMarginTop - paddingTop`, `marginBottom = ownMarginBottom - paddingBottom`.

| Text | Padding top / bottom |
|---|---|
| 14 without a line height | 4 / 2 |
| 14/19, 13/18, 12/16 | 3 / 1, 2 / 1, 2 / 1 |

`fontScale` is the system text size, capped where the text caps it. Number-only text needs
none. Reference: `src/domain/textMarks.ts`, `src/shared/markRoom.ts`.

## Spacing scale

| Token | px | Typical use |
|---|---|---|
| xxs | 2 | Hairline gaps (stat value to label) |
| xs | 4 | Icon-to-text in pills, list-card vertical padding, hint margin |
| label | 6 | **Field label to its control**; small 6 gaps (chip icon gap, tab bar inner padding) |
| sm | 8 | Button icon gap, chip wrap gap, stacked buttons, section header gap |
| md | 12 | **Gap between fields in a form card**, gaps inside list rows, button row gap |
| inset | 14 | Input, select and chip side padding, tile padding, menu row side padding |
| lg | 16 | Screen side padding, card padding, list row padding on all four sides, gap between cards in a form page |
| xl | 20 | Sheet side padding, feature-card padding, dialog padding |
| xxl | 24 | Space above a section header |
| xxxl | 32 | Large separations |
| pageBottom | 112 | Scroll padding so a floating tab bar never covers the last item |
| modalBottom | 120 | Same for full-page modals with a sticky footer |

## Radius

| Token | Base | Noir-gold | Used for |
|---|---|---|---|
| hairline | 3 | 2 | Tiny marks |
| xs | 6 | 4 | Checkbox uses xs + 1 = 7 |
| sm | 10 | 6 | Small tiles |
| md | 12 | 8 | Nav-row icon tiles; item icon tile uses md + 2 = 14 |
| lg | 16 | 10 | Inputs, selects, stat tiles, filter button, feature-card chips |
| card | 20 | 12 | Cards, list cards, tiles, signal cards |
| xl | 24 | 14 | Feature card, dialogs, dropdown sheet |
| sheet | 28 | 18 | Bottom-sheet top corners |
| round | 999 | 999 | Buttons, chips, pills, search, segment track, tab bar, icon buttons |

Nested corners: an inner block takes the outer radius minus its inset, rounded to the scale. The feature card (xl 24) holds its calendar block 12 in, so the chips in that block take md 12. The calendar days sit there too, with no panel; md would nest exactly, but they take one step smaller, sm 10, so a 40-wide day still reads as a square.

Buttons are always fully rounded (pill). Text inputs are not: they use `lg`. (In the reference
app the slate theme also tightens corners to card 14 / lg 12 / xl 18 / sheet 24; the house
default keeps the base scale.)

## Sizing

| Token | px | What |
|---|---|---|
| control | 48 | Button and text-field min height; a large figure input is control + 8 = 56 |
| iconButton | 42 | Round icon button, back button |
| search | 46 | Search bar height |
| row | 64 | Reference only: list rows have no min-height; they are content + 32 (74 with a 42 tile) |
| tabBase | 64 | Floating tab bar height and the round main-action button |
| appHeader | 64 | Main-tab header (avatar, greeting, actions) |
| secondaryHeader | 60 | Sub-page header with back button; page-modal header is 64 |
| sheetHeader | 58 | Bottom sheet / dropdown header |
| calendarCell | 44 | Month calendar day (about 39 wide at 360); holds a number and a short amount |

Other fixed sizes: compact button 38, pill button 32, chip 36, suggestion chip 34, segment 38,
status pill 24, checkbox 24, selection mark 22 (a selected row's check takes its mark's size),
avatar 46 (42 in rows), item icon tile 40 (42 in rows and forms, 32 in to-do rows, 26 in child
rows, 22 in a stack), tile icon 34, signal icon 38, dialog icon 48, sheet handle 44 x 5,
progress bar 8 (6 in a parent row, 4 in a child row), badge 18, medal 48 (88 large),
selection bar 52, tab 50, empty-state art 120.

Threaded list: line 1.5 `borderStrong`, elbow radius 8, 12 from the spine to the child content,
fold tap area from 14 left of the line. Tab bar: selected tab 1.5x each other tab, 220ms slide,
labels cut with 6 faded ends.

## Opacity, fills and motion

Named constants in the reference app's `src/shared/ui/common.ts`; CSS `--ds-opacity-*`,
`--ds-fill-*` (percentages, for `color-mix()`) and `--ds-motion-switch`.

| Token | Value | What |
|---|---|---|
| opacity.pressed | 0.82 | Pressed controls: buttons, chips, segments, calendar days (the reference app still uses 0.75 on pill buttons and 0.7 on icon buttons and nav rows; tabs have no pressed look) |
| opacity.dimmed | 0.6 | The unchosen options beside a chosen one (the feature card's filter chips); a medal not earned yet; a locked option's preview (never its text). Pressed, it multiplies: 0.6 x 0.82, dimmer, never lit |
| fill.selected | 0.2 | The text color (`onHero`) over a chosen segment or chip on a colored surface: the feature card's view switch and filter chips |
| fill.quiet | 0.07 | The text color over a cell without data, so a grid still reads as cells (Month calendar days) |
| motion.switchMs | 250 | A view switch inside a card: the card's height eases from the old to the new content's (ease-out cubic) and the new content fades in, a fifth of the duration late. Skipped on the first render and with reduced motion |
| motion.foldMs | 280 | A control that folds its words away to icons (the feature card's view switch, 3 s after it appears or is used): each segment's width runs down to a 28 circle while the word fades out and the icon fades in, ease-out cubic. Instant with reduced motion |

Other durations, not tokens: tab highlight slide 220ms (ease 0.4, 0, 0.2, 1); header block hide
200ms; back-to-top 220ms; This month button zoom 160ms; celebration medal 420ms, its lines 260ms.

Disabled stays 0.45 (buttons). On a colored tint, pick the text color by contrast, not by eye:
of the light and the dark text, the one with the higher WCAG contrast ratio on that color
(`readableOn` / `contrastRatio` in `src/theme/color.ts`); aim for 3:1 at least on
short bold figures, 4.5:1 for body text.

## Borders and elevation

- Card border: hairline (1 physical pixel) in `border`. Inputs and secondary buttons: 1px in
  `border` / `borderStrong`. Row dividers: 1px `divider`. Sheet footer and dropdown header
  dividers: hairline `divider`.
- Focus ring: 3px ring 3px outside the field, `accent` at 24% (42% in dark). Error: `danger`.
- Shadows are soft and tinted with the palette's `shadow` color (not black in light mode):

| Token | CSS (light) | Android elevation | Used on |
|---|---|---|---|
| card | `0 4px 16px shadow/0.07` | 2 | Cards, primary button, search, active segment, tiles |
| raised | `0 8px 24px shadow/0.10` | 4 | Feature card |
| floating | `0 14px 36px shadow/0.16` | 10 | Tab bar, main-action button, sheets, dialogs, dropdowns |

  Dark mode multiplies the opacity by 1.6.

## Icons

A line icon set on a 24 x 24 grid, round caps and joins, outlines only (a few filled dots).
Stroke width comes from the palette: 1.8 (most), 1.9 (beach), 1.5 (noir-gold). The active tab
icon and tiny badge glyphs go heavier (2.1 / 2.6). Draw or pick icons for the product's own
domain in this style.

| Size | Where |
|---|---|
| 11 | Badge glyph on an icon tile, row tags |
| 12-15 | Pill icons, chips on the feature card, suggestion-chip icon |
| 16 | Search clear, filter icon, tile action |
| 18 | Button icons, chevrons, select carets, search icon, tile icon |
| 20 | Header icon buttons, nav-row icons, back chevron, signal icon |
| 21 | Tab bar icons |
| 28 | Plus in the main-action button |
| ~52% of the tile | Glyph inside a tinted icon tile (min 18) |

A palette may add a tiny flourish (~7 units: leaf, shell, diamond, sparkle) to item icons in a
light decorative color; the default palette draws none.

## Color roles

Every palette defines these (values: `palettes.md`).

| Group | Roles | Meaning |
|---|---|---|
| Canvas | background | App background behind everything |
| Surfaces | surface, surfaceRaised, surfaceSoft, surfaceSunken | Cards; raised cards; inputs and soft tiles; wells |
| Controls | control, controlStrong | Progress track, sheet handle, neutral fills |
| Lines | border, borderStrong, divider | Card and input border; secondary button and checkbox; row dividers |
| Text | text, subtle, muted, placeholder | Primary; secondary body and field labels; meta and hints; placeholders and dots |
| Brand | accent, accentStrong, accentSoft, onAccent | Primary action, focus, active states; soft fills for ghost buttons and chips |
| Highlight | highlight, highlightSoft, onHighlight | Notification badge and attention marks: a second hue clearly apart from the accent (warm in most palettes, blue in Slate) |
| Status | positive, negative, neutral, warning, info, tertiary (each + Soft) | Direction and state: up/done/gain, down/overdue/loss, unchanged, needs attention, informational, a third kind of state |
| Danger | danger, dangerSoft, dangerText | Destructive actions and errors |
| On status | onSignal | Text or glyph on a solid status color |
| Selection | selection, segmentTrack, segmentActive, onSegmentActive | Selected rows; segmented control and active chip |
| Feature card | heroStart, heroEnd, onHero, onHeroMuted, heroChip, onHeroPositive, onHeroNegative | The one gradient card and text on it |
| Tab bar | tabBar, tabBarBorder, tabActive, tabActiveBackground, tabInactive | Floating tab bar |
| Overlays | overlay, confirmOverlay, blurBackdrop, frosted, heroFrosted, floatingSurface, floatingBorder | Scrims, frosted glass, floating chrome |
| Misc | fadeStart/fadeEnd, badgeRing, shadow | Fade at a list's bottom edge, ring around badges, shadow tint |

`labelPalette` (10 colors) gives user-made labels, tags, categories and chart series a stable
color: hash the label text and pick `palette[hash % 10]`.

Map your domain onto these roles instead of adding new ones: "done" and "overdue" are
positive and negative; "in review" is warning or info; "shared with others" can be tertiary.

### Tints

Icon tiles and tinted cards use a **solid** tint, not transparency: the color mixed over the
surface at 12% (20% in dark). Signal cards use 0.75x for the card and 2x for its border.
Focused fields mix the accent into their background at 6% (12% dark). Solid tints stop any
decoration behind from showing through.

In CSS: `color-mix(in srgb, var(--ds-positive) var(--ds-tint), var(--ds-surface))`
(`--ds-tint` is 12% or 20% per scheme).

Reference: IOMoney `src/theme/base.ts`, `src/theme/types.ts`, `src/theme/color.ts`,
`src/shared/icons/*`.
