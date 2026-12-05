# Components

Anatomy, states and internal spacing. Token names refer to `tokens.md`. Content in the
examples is placeholder: use your product's own.

Shared states for anything tappable:

| State | Look |
|---|---|
| Pressed | Opacity 0.82 (buttons), 0.7 (icon buttons, nav rows), 0.75 (pills); rows get `surfaceSoft` |
| Disabled | Opacity 0.45, nothing else changes |
| Selected row | Background `selection` |
| Focus (fields) | Border `accent`, 3px ring outside at 24% accent (42% dark), background tinted 6% (12% dark), label turns `accent` |
| Error (fields) | Same as focus in `danger`; label and message in `dangerText`; error wins over focus |

## Button

Pill shape, icon + label as one centered group.

| Part | Value |
|---|---|
| Height | min `control` 48 (compact: 38) |
| Radius | `round` |
| Padding | 0 x `lg` 16 (compact: `md` 12) |
| Icon | 18, gap `sm` 8 before the label |
| Label | body 14 / line 18, bold, centered, up to 2 lines |
| Layout | Buttons in a row share the width, gap `md` 12; stacked: gap `sm` 8 |

| Variant | Background | Label/icon | Extra |
|---|---|---|---|
| Primary | `accent` | `onAccent` | `shadow.card` |
| Secondary | `surface` | `text` | 1px `borderStrong` |
| Danger | `danger` | `onSignal` | |
| Ghost | `accentSoft` | `accent` | |

When a long label wraps to two lines, drop the icon so the label stays centered. Never shrink
the font to fit.

**Icon button**: 42 x 42 circle, `surfaceSoft`, icon 20 in `text`. Bordered variant (headers):
transparent with a frosted fill and 1px `floatingBorder`. Hit area extends 6 beyond.

**Pill button** (small action beside a section title, e.g. "+ Add"): min height 32, padding
0 x 12 (4 vertical when the text wraps), `accentSoft`, icon 15 + label 12/16 bold in `accent`,
gap 4.

## Card

| Part | Value |
|---|---|
| Background | `surface` |
| Radius | `card` 20 |
| Border | hairline `border` |
| Padding | `lg` 16 |
| Gap between children | `md` 12 |
| Shadow | `shadow.card` |

Variants:
- **List card**: same box, padding 4 top and bottom, 0 sides, clipped; rows bring their own
  padding.
- **Rows card**: a card of divided rows; each row has 12 above and below, a 1px `divider`
  between rows, none after the last.
- **Signal card** (tip or warning): solid tint of a status color (0.75x soft tint), 1px border
  (2x tint), radius `card`, padding 16, gap 12; 38 round icon tile, title 15 extra-bold, text
  13/18 in `subtle`.
- **Tile** (two per row): min height 104, `flexBasis 45%` in a wrapping grid with gap 12, radius
  `card`, 1px `border`, padding 14; header = 34 round tinted icon + label 12 bold `muted`; figure
  18 in the tone color, one line, shrinks to 14 and then switches to a compact form.
- **Stat tile** (three per row): min height 72, `surfaceSoft`, radius `lg`, padding 12, figure 20
  over an UPPERCASE caption label.

### Feature card

The one gradient surface; at most one per screen, at the top of a main screen, holding the
screen's headline figure. Radius `xl` 24, `shadow.raised`, min height 210, padding 20, gap 12.
Gradient `heroStart` -> `heroEnd` (top-left to bottom-right); optional decoration along the right
or bottom edge at the palette's hero decor opacity.

1. Top row: a filter chip (min height 32, padding 0 x 12, round, frosted `heroFrosted`, icon 15
   + text 13 bold `onHero` + chevron 14).
2. Label: 13 semiBold `onHeroMuted`, 4 above.
3. Headline figure: hero 32, figures style, tight tracking, max 84% width, one line (shrinks
   to fit). Plain `onHero`, or `onHeroPositive` / `onHeroNegative` when it has a direction.
4. Two sub-figure chips side by side (gap 8, max 88% width): radius `lg`, frosted, padding 12,
   gap 2; icon 15 + UPPERCASE caption label in `onHeroMuted`; figure 15.
5. Footnote: 12 medium `onHeroMuted` ("Updated 5 min ago", "24 items this week").

## Field + label

```
Label (12 bold, subtle)          <- 6 (xs + 2)
[ control, 48 high, radius lg ]
Hint / error (12/17)             <- 4 above
```

| Part | Value |
|---|---|
| Label | label 12, bold, `subtle`, not uppercase |
| Label to control | `xs + 2` = 6 |
| Control | min height 48, radius `lg` 16, 1px `border`, background `surfaceSoft` |
| Input text | bodyLarge 15 medium `text`, padding 0 x 14; placeholder in `placeholder` |
| Multiline | min height 112, top padding 12, text starts at the top |
| Hint | 12/17 regular `muted`, 4 above; an error replaces it in `dangerText` |
| Between fields | `md` 12 from the bottom of one control (or its hint) to the next label |

**Select / date button**: same box, padding 0 x 14, value 15 semiBold `text`, trailing chevron
or calendar icon 18 `muted`, gap 8. Opens a centered dropdown sheet (radius `xl`, max 72%
height, header 58 with a 17 extra-bold title and hairline divider; options min height 50,
padding 0 x 16, active option on `selection` with `accent` bold text and a check).

**Large figure input** (quantity, duration, price): height 56; an optional 48-wide leading
segment separated by a 1px `border` line holds a 36 round toggle (for example a +/- sign in
`positiveSoft`/`negativeSoft`, or a unit). Figure 20, figures style.

**Search**: height 46, fully round, `surface` with `shadow.card`, search icon 18 + input 14,
padding 0 x 16, gap 8, clear icon 16 when filled.

**Checkbox row**: min height 52, 24 box (radius 7, 2px `borderStrong`, `surface`; checked =
`accent` fill with a 16 check in `onAccent`), gap 12, label 14 bold, optional hint.

## Chips and segmented control

**Segmented control** (2-4 choices, one active):
- Optional title above as a field label, gap 6.
- Track: `segmentTrack`, round, padding 4, gap 4.
- Segment: equal width, min height 38, round, padding 4 x 8, text 13 bold `subtle`, centered,
  up to 2 lines.
- Active: `segmentActive` + `shadow.card`, text `onSegmentActive`.

**Choice chips** (wrapping, many options): min height 36, round, padding 0 x 14, 1px `border`,
`surface`, text 13 bold `subtle`, one line with ellipsis, max width 100%; gap 8. Active:
`segmentActive` fill and border, text `onSegmentActive`.

**Suggestion chips** (tap to fill a field): min height 34, round, padding 0 x 12, `accentSoft`,
text 13 bold `accent`, optional icon 14 with gap 6.

**Status pill**: min height 24, round, padding 0 x 10, caption 11 bold, icon 12, colored text on
its soft tint. **Row tag**: padding 1 x 6, round, `surfaceSoft` with 1px `border`, icon 11 + text
11 bold `subtle`.

## List row (item row)

```
[tile 42] Title (14/19 bold, up to 2 lines)        trailing figure / status
          Meta · Meta (12/16 muted)                  (14, figures style)
          [tag] [tag]
```

| Part | Value |
|---|---|
| Height | min `row + 12` = 76 |
| Padding | 12 vertical, 16 horizontal |
| Gap | `md` 12 between tile, text and trailing part |
| Leading | Icon tile 42 x 42, radius `md + 2` 14, solid soft tint of the item's color (`labelPalette`), glyph ~52% in that color. Optional state badge: 18 circle with a 2px `badgeRing` ring at the bottom-right (-4, -4), glyph 11 in `onSignal` on a status color. A round avatar or a checkbox can replace the tile. |
| Title | 14/19 bold `text`, up to 2 lines |
| Meta | 12/16 medium `muted`, each part one line, parts joined by a 3px dot in `placeholder`, 3 above |
| Tags | Row tags, gap 4, 4 above |
| Trailing | A figure (14, figures style, never wraps or shrinks; the title wraps instead), a status pill, or a chevron 18 `muted`. Optional small marker (e.g. a star 14 in `warning`) below, gap 3 |
| Divider | 1px `divider` under every row except the last |
| Pressed | `surfaceSoft` background |

**Nav row** (settings style): 12 above and below, 42 icon tile (radius `md`, soft tint, icon 20),
title 14/19 bold, subtitle 12/16 medium `muted` 2 above, chevron 18 `muted`, gap 12.

**Detail row** (label / value): min height 46, label 14 medium `muted` left, value 14 bold
`text` right-aligned, hairline divider.

## Sheet and modal

**Bottom sheet**:
- Scrim `overlay` (or the screen blurred and dimmed by `blurBackdrop`).
- Sheet: `surface`, top corners `sheet` 28, max 90% height, `shadow.floating`, slides up.
- Handle: 44 x 5, round, `controlStrong`, 10 from the top, centered.
- Header: min height 58, padding left 20 / right 12, title 20 extra-bold tight, actions gap 4,
  close icon button on the right.
- Body: padding 4 top, 20 sides, 20 bottom, gap 16.
- Footer: padding 12 top, 20 sides, hairline `divider` on top, buttons in a row with gap 12.

**Full-page modal** (create / edit forms): `background` canvas; header 64 high (padding left 20,
right 12) with a 24 extra-bold title and a bordered close icon button, optional decoration
behind. Content padding 8 top, 16 sides, 16 between cards, 120 + safe area at the bottom.
Sticky footer: `surface`, hairline top divider, padding 12 top, 16 sides, 16 + safe area
bottom; Secondary "Cancel" + Primary action side by side.

**Confirm dialog**: centered, scrim `confirmOverlay`, 20 around; card radius `xl` 24, padding 20,
gap 12, `shadow.floating`; 48 round icon tile, title 20 extra-bold, message 14/20 `subtle`;
actions in a row with gap 12, 8 above.

## Empty state

Centered column: padding 20 x 16, gap 4. Illustration 120 (a small scene from the product's
domain), title 15 bold `text` 8 below the art, text 13/18 regular `muted`, max width 260,
centered. An optional action (usually a button) under the text.

## Headers

**Section header** (inside a scroll page): row, gap 8, 24 above (8 for the first), 12 below.
Optional 20 ornament before the title; title 18/24 extra-bold tight, up to 2 lines; optional
subtitle 12 medium `muted`; optional pill button on the right.

**App header** (main tabs only): height 64, padding 0 x 16, gap 12. Avatar 46 round, then a
two-line greeting (12/15 semiBold `muted` over 18/22 extra-bold `text`), then bordered icon
buttons with gap 8. Unread badge on an icon: min 18 circle, `highlight` with a 2px `badgeRing`,
digits 10 extra-bold `onHighlight`, "9+" above 9. Optional decoration behind.

**Screen header** (sub-pages): height 60, padding 0 x 16, gap 12. Bordered back button 42 with a
chevron 20, title 20/26 extra-bold tight (one line), optional subtitle 12 medium `muted`,
optional right slot.

## Tab bar

Floats over the content at the bottom; content scrolls under it (pages keep 112 bottom
padding).

| Part | Value |
|---|---|
| Container | absolute bottom, padding 8 top, 16 sides, bottom = max(12, safe area); gap 12 |
| Pill | flex 1, height 64, round, 1px `tabBarBorder`, frosted glass (blur tinted `frosted`; solid when blur is off), `shadow.floating`, padding 0 x 6 |
| Tab | flex 1, height 52, round; icon 21 over label 11 bold, gap 2 |
| Inactive | icon and label `tabInactive` |
| Active | `tabActiveBackground` capsule, icon and label `tabActive`, icon stroke 2.1 |
| Main action | separate 64 circle on the right, `accent`, plus 28 (stroke 2.4) in `onAccent`, `shadow.floating` |

Up to four tabs. Only main tabs show the app header; deeper pages use the screen header.

Reference: IOMoney `src/shared/ui/*` (buttons, inputs, layout, list rows, sheets, navigation,
common styles) and its overview screen.
