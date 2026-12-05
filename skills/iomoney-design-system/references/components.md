# Components

Anatomy, states and internal spacing of IOMoney's shared components. Sources:
`src/shared/ui/buttons.tsx`, `inputs.tsx`, `layout.tsx`, `ledger.tsx`, `sheets.tsx`,
`navigation.tsx`, `common.ts`, and the overview card in
`src/features/ledger/screens/DashboardScreen.tsx`. Token names refer to `tokens.md`.

Shared states for anything tappable:

| State | Look |
|---|---|
| Pressed | Opacity 0.82 (buttons), 0.7 (icon buttons, nav rows), 0.75 (pills); rows get `surfaceSoft` |
| Disabled | Opacity 0.45, no other change |
| Selected row | Background `selection` |
| Focus (fields) | Border `accent`, 3px ring outside at 24% accent (42% dark), background tinted 6% (12% dark), label turns `accent` |
| Error (fields) | Same as focus with `danger`; label and message in `dangerText`; error wins over focus |

## Button

Pill shape, icon + label as one centered group.

| Part | Value |
|---|---|
| Height | min `control` 48 (compact: 38) |
| Radius | `round` |
| Padding | 0 x `lg` 16 (compact: `md` 12) |
| Icon | 18, gap `sm` 8 before the label |
| Label | body 14 / line 18, bold, centered, up to 2 lines |
| Layout | Buttons in a row share width (`flex: 1`), gap `md` 12; stacked: gap `sm` 8 |

| Variant | Background | Label/icon | Extra |
|---|---|---|---|
| Primary | `accent` | `onAccent` | `shadow.card` |
| Secondary | `surface` | `text` | 1px `borderStrong` |
| Danger | `danger` | `onSignal` | |
| Ghost | `accentSoft` | `accent` | |

When a long label wraps to two lines, the icon is dropped so the label stays centered. Do not
shrink the font to fit.

**Icon button**: 42 x 42 circle, `surfaceSoft`, icon 20 in `text`. Bordered variant (app and page
headers): transparent with frosted fill, 1px `floatingBorder`. Hit slop 6.

**Pill button** (small action next to a section title, e.g. "+ Add"): min height 32, padding
0 x 12 (4 vertical when text wraps), `accentSoft` background, icon 15 + label 12/16 bold in
`accent`, gap 4.

## Card

| Part | Value |
|---|---|
| Background | `surface` |
| Radius | `card` (20) |
| Border | hairline `border` |
| Padding | `lg` 16 |
| Gap between children | `md` 12 |
| Shadow | `shadow.card` |

Variants:
- **List card**: same box, padding `xs` 4 top/bottom, 0 sides, `overflow: hidden`; rows bring
  their own padding.
- **Rows card**: a card of divided rows; each row has `md` 12 above and below, divider 1px
  `divider` between rows, none after the last.
- **Signal card** (tip / warning): solid tint of the signal color (0.75x soft tint), 1px border
  (2x tint), radius `card`, padding 16, gap 12; 38px round icon tile, title 15 extra-bold,
  text 13/18 in `subtle`.
- **Metric tile**: min height 104, half width (`flexBasis 45%`, grid gap 12), radius `card`,
  1px `border`, padding 14; header = 34px round tinted icon + label 12 bold `muted`; value
  18 numeric in the tone color, one line, shrinks to 14 then switches to a compact amount.
- **Stat tile**: min height 72, `surfaceSoft`, radius `lg`, padding 12, value 20 numeric over an
  UPPERCASE caption label.

### Overview (hero) card

The one place with a gradient. Radius `xl` 24, `shadow.raised`, min height 210, padding 20,
gap 12. Linear gradient `heroStart` -> `heroEnd`, theme artwork layered on top at
`art.heroOpacity`.

1. Top row: period chip (min height 32, padding 0 x 12, round, frosted `heroFrosted`, calendar
   icon 15 + text 13 bold `onHero` + chevron 14).
2. Label: 13 semiBold `onHeroMuted`, 4 above.
3. Value: hero 32 numeric, tight tracking, colored by sign (`onHeroPositive` / `onHeroNegative`
   / `onHero` for zero), shrinks to fit on one line; max 84% width.
4. Two flow chips side by side (gap 8, max 88% width): radius `lg`, frosted, padding 12, gap 2;
   icon 15 + UPPERCASE caption label in `onHeroMuted`; amount 15 numeric by sign.
5. Footer line: 12 medium `onHeroMuted` ("12 records in this period").

## Field + label

```
Label (12 bold, subtle)          <- 6px (xs + 2)
[ control, 48 high, radius lg ]  <- input
Hint / error (12/17)             <- 4px above
```

| Part | Value |
|---|---|
| Label | label 12, bold, `subtle`, no uppercase |
| Label to control | `xs + 2` = 6 |
| Control | min height 48, radius `lg` 16, 1px `border`, background `surfaceSoft` |
| Input text | bodyLarge 15 medium `text`, padding 0 x 14; placeholder `placeholder` |
| Multiline | min height 112, top padding 12, text from the top |
| Hint | 12/17 regular `muted`, 4 above; error replaces it in `dangerText` |
| Between fields | `md` 12 from the bottom of one control (or hint) to the next label |

**Select / date button**: same box, padding 0 x 14, value 15 semiBold `text`, trailing
chevron-down or calendar icon 18 `muted`, gap 8. Opens a centered dropdown sheet (radius `xl`,
max 72% height, header 58 with title 17 extra-bold and a hairline divider; options min height
50, padding 0 x 16, active option `selection` background with `accent` bold text and a check).

**Amount field**: height 56; a 48px sign button on the left separated by a 1px `border` line;
the sign button inside it is a 36 circle tinted `expenseSoft` with a minus (20, stroke 2.6) in `expense`, or `incomeSoft` with a plus
in `income`. Amount text 20 numeric with lining figures.

**Search**: height 46, fully round, `surface` with `shadow.card`, search icon 18 + input 14,
padding 0 x 16, gap 8, clear (x) icon 16 when filled.

**Checkbox row**: min height 52, 24px box (radius 7, 2px `borderStrong`, `surface`; checked =
`accent` fill with a 16px check in `onAccent`), gap 12, label 14 bold, optional hint below.

## Chips and segmented control

**Segmented control** (2-4 choices, one active):
- Optional title above it as a field label, gap 6.
- Track: `segmentTrack`, radius round, padding 4, gap 4.
- Segment: equal width, min height 38, radius round, padding 4 x 8, text 13 bold `subtle`,
  centered, up to 2 lines.
- Active: `segmentActive` background + `shadow.card`, text `onSegmentActive`.

**Choice chips** (wrap, many options): min height 36, radius round, padding 0 x 14, 1px
`border`, `surface`, text 13 bold `subtle`, one line with ellipsis, max width 100%; wrap gap 8.
Active: `segmentActive` fill and border, text `onSegmentActive`.

**Suggestion chips** (tap to fill a field): min height 34, round, padding 0 x 12, `accentSoft`,
text 13 bold `accent`, optional icon 14 with gap 6.

**Status pill**: min height 24, round, padding 0 x 10, caption 11 bold, icon 12, colored text on
its soft tint. **Row tag**: padding 1 x 6, round, `surfaceSoft` with 1px `border`, icon 11 +
text 11 bold `subtle`.

## List row (transaction row)

```
[icon 42] Title (14/19 bold, up to 2 lines)          +1,250,000 VND
          Category · 12/11/2026 (12/16 muted)           (14 numeric)
          [tag] [tag]
```

| Part | Value |
|---|---|
| Height | min `row + 12` = 76 |
| Padding | 12 vertical, 16 horizontal |
| Gap | `md` 12 between icon, text and amount |
| Leading | Category tile 42 x 42, radius `md + 2` 14, soft tint of the category color, glyph ~52% in the category color. A badge (18 circle, 2px `categoryStroke` ring, bottom-right at -4) shows + in `income` or - in `expense`. |
| Title | 14/19 bold `text`, up to 2 lines |
| Meta | 12/16 medium `muted`, one line each part, separated by a 3px dot in `placeholder`, 3 above |
| Tags | Row tags, gap 4, 4 above |
| Amount | 14 numeric, tight, tabular + lining figures, colored by tone, never shrinks or wraps (the title wraps instead); optional star 14 in `warning` below, gap 3 |
| Divider | 1px `divider` under every row but the last |
| Pressed | `surfaceSoft` background |

**Nav row** (settings-style): 12 above/below, 42px icon tile (radius `md`, soft tint, icon 20),
title 14/19 bold, subtitle 12/16 medium `muted` 2 above, chevron-right 18 `muted`, gap 12.

**Detail row** (label / value): min height 46, label 14 medium `muted` left, value 14 bold
`text` right-aligned, hairline divider.

## Sheet and modal

**Bottom sheet**:
- Scrim `overlay` (or a blur of the app dimmed by `blurBackdrop`).
- Sheet: `surface`, top corners `sheet` 28, max 90% height, `shadow.floating`, slides up.
- Handle: 44 x 5, round, `controlStrong`, 10 from the top, centered.
- Header: min height 58, padding left 20 / right 12, title 20 extra-bold tight, actions gap 4,
  close icon button on the right.
- Body: padding 4 top, 20 sides, 20 bottom, gap 16.
- Footer: padding 12 top, 20 sides, hairline `divider` top border, buttons in a row with gap 12.

**Full-page modal** (add / edit forms): `background` canvas, header 64 high (padding left 20,
right 12) with title 24 extra-bold tight and a bordered close icon button, theme page-header art
behind it. Content padding 8 top, 16 sides, gap 16 between cards, 120 + safe area at the
bottom. Sticky footer: `surface`, hairline top divider, padding 12 top, 16 sides, 16 + safe
area bottom, Secondary "Cancel" + Primary "Save" side by side.

**Confirm dialog**: centered card, scrim `confirmOverlay`, padding 20 around; card radius `xl`
24, padding 20, gap 12, `shadow.floating`; 48px round icon tile, title 20 extra-bold, message
14/20 `subtle`; actions in a row with gap 12, 8 above.

## Empty state

Centered column: padding 20 x 16, gap 4. Theme illustration 120px (a small scene that suits the
context), title 15 bold `text` 8 below the art, text 13/18 regular `muted`, max width 260,
centered. An optional action (usually a button) sits under the text.

## Headers

**Section header** (inside a scroll page): row, gap 8, 24 above (8 for the first one), 12 below.
A 20px theme ornament (sprig, shell...) before the title; title 18/24 extra-bold tight, up to 2
lines; optional subtitle 12 medium `muted`; optional pill button at the right.

**App header** (main tabs only): height 64, padding 0 x 16, gap 12. Avatar 46 round, then a
two-line greeting (12/15 semiBold `muted` over 18/22 extra-bold `text`), then bordered icon
buttons (bell, settings) with gap 8. An unread badge sits on the bell: min 18 circle,
`highlight` with 2px `categoryStroke` ring, digits 10 extra-bold `onHighlight`, "9+" above 9.
Theme header art fills the background.

**Screen header** (sub-pages): height 60, padding 0 x 16, gap 12. Bordered back button 42 with
a chevron-left 20, then title 20/26 extra-bold tight (one line) and optional subtitle 12 medium
`muted`; optional right slot. Theme page-header art behind.

## Tab bar

Floats over the content at the bottom; content scrolls under it (pages keep 112px bottom
padding).

| Part | Value |
|---|---|
| Container | absolute bottom, padding 8 top, 16 sides, bottom = max(12, safe area); gap 12 |
| Pill | flex 1, height 64, round, 1px `tabBarBorder`, frosted glass (live blur tinted `frosted`; solid `frosted` over `surface` when blur is off), `shadow.floating`, padding 0 x 6 |
| Tab | flex 1, height 52, round; icon 21 over label 11 bold, gap 2 |
| Inactive | icon and label `tabInactive` |
| Active | `tabActiveBackground` capsule, icon and label `tabActive`, icon stroke 2.1 |
| Add button | separate 64 circle to the right, `accent`, plus 28 (stroke 2.4) in `onAccent`, `shadow.floating` |

Four tabs: Home, Ledger, Debts, Notes. Only these show the app header; every other page is
a sub-page with a back header.
