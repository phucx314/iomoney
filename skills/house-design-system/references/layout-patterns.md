# Layout and patterns

## The 360 grid

Design for a **360px-wide** phone first (the narrowest common Android width); everything must fit
there without horizontal scroll or clipped figures. Wider phones get the same column.

```
|16|           328 content            |16|
```

- Screen side padding `lg` 16; content column 328 at 360.
- Scroll pages: 12 on top under the header, `pageBottom` 112 (+ safe area) at the bottom when a
  floating tab bar is present.
- Cards stack with 12 between them (20 for a looser group); form pages use 16.
- Section header: 24 above, 12 below (8 above the first). Every block on a main screen sits under
  one, a single card too (a summary card with an Open action): nothing hangs under the block
  above without a title.
- A block with nothing to show invites instead of showing zeros: a short title ("No trips
  yet"), one hint line and one action ("Add a trip"). A block that only lists what needs doing
  now (items due, items to confirm) leaves instead, section header and all, when there is
  nothing to do.
- Two-up tiles: half width each, gap 12 (8 inside the feature card). Three-up stat tiles:
  `flexBasis 30%`, gap 8, wrapping when they do not fit.
- Web and tablets: keep app-like screens as one centered column (about 480-560 wide) instead of
  stretching cards; content sites can use a wider grid built from the same spacing scale.

Vertical rhythm of a typical main screen at 360:

```
App header 64
  12
Feature card (min 210; calendar mode about 420: top row, 3 filter chips, month grid, footnote)
  24  Section header (ornament 20 + title 18/24 + pill button)
  12
List card (rows padded 16 on every side, 1px dividers)
  ...
  112 bottom padding, tab bar floating over it
```

## Forms

Every form follows the same rhythm.

- Page: full-page modal (or a sheet for 1-3 fields), content padding 8 top / 16 sides,
  **16 between cards**.
- Fields are grouped into cards by topic. Each card: padding 16, **gap 12 between children**.
- Inside a field the **label sits 6 above its control** (`space.label`).
- So from the bottom of one control to the next field's label: **12**. Never put a label
  directly under the control above it, and never more than one card gap.
- A group heading over several fields sits 8 above its first field; the fields under it keep
  12 between them.
- Hints sit 4 under the control, 12/17 `muted`; an error replaces the hint.
- A checkbox row (min height 52) counts as one field in the 12 rhythm.
- Suggestion chips go right under the field they fill, inside the same rhythm.
- Two short fields may share a row (equal width, gap 12).
- A small action that belongs to one field (a "?" that explains it, copying its value) sits at
  the end of its label line, 22 round, and never makes the label line taller (Help button).
- Optional fields most people skip are folded under a fold row ("Opening count (optional)")
  that opens them in place.
- A form a code can fill starts with a scan row: two secondary buttons (camera, photo).
- A failed save is said once, first in the body (alert icon + `dangerText`); an error about one
  field goes under that field.
- Sticky footer: Cancel (secondary) + the primary action, equal width, gap 12.
- **Essentials first.** The first card holds only what must be filled in. A two-way choice
  that changes the meaning of the rest (which direction, which kind) goes on top as an untitled
  Segmented control. The usual choices most people leave alone fold into one options line
  ("Paper copy · Today · Due 30/11", chevron `accent`) that opens them in place; it starts open
  when it holds a value the user set.
- A field that cannot apply right now is replaced by one line saying why (`info` 14 + hint),
  never shown disabled.
- A calculated part gets one live summary box as its single check (`surfaceSoft`;
  `dangerSoft` + `dangerText` when it blocks the save).
- Long forms keep Save enabled and check on press: only the first field that blocks it gets
  one sentence under it and the focus (scrolled into view); the message goes when the field
  changes. Short forms with their one check in view may disable Save until valid instead.

```
Card ┌───────────────────────────────┐
 16  │ Title                          │  label 12 bold subtle
     │   6                            │
     │ [ What needs doing?        ]   │  48 high
     │   4                            │
     │ Keep it short; details below.  │  hint 12/17 muted
     │   12                           │
     │ List                           │
     │   6                            │
     │ [ Home                  (v) ]  │
     │   12                           │
     │ Due date                       │
     │   6                            │
     │ [ 06/12/2026          (cal) ]  │
 16  └───────────────────────────────┘
       16
Card ┌ ...
```

## Navigation and Back

- One history of pages: opening a page remembers where it was opened from, and Back (the
  header's arrow and the phone's) returns there, even when the page can be reached from several
  places. A page already in the history is returned to rather than stacked again, so there are
  no loops; keep about 20 at most.
- The bottom tab bar starts the history over on a main tab. With no history, a page goes to its
  usual parent (Settings for its sub-pages, otherwise Home), and Back on Home asks to leave.
- The phone's Back closes what is open first: a help sheet over a sheet, then the sheet (asking
  about unsaved changes where there are any), then the page.
- A picker's "Add …" opens the new item's sheet over the form and returns to the form with the
  new item picked, so nobody leaves a form to create what they want to pick.
- A sheet, dialog or page modal left open on a page that another tab now covers closes itself.
- The tab bar switches first and the new screen follows on the next frame; tabs that were
  opened stay mounted (and keep their scroll), their decoration paused while hidden.

## Long lists

- **Header block that hides.** Search, view tabs and filters sit in one block over the list.
  Scrolling down 56 from where the scroll last turned slides it up and fades it (200ms);
  scrolling up 56 brings it back; near the top it always shows. It stays while search is
  focused, filters are open, selection mode is on, or any overlay is open. Only that block
  moves: the page header and the tab bar stay.
- **Back to top**: a frosted "Top" pill centered above the tab bar, past 520 of scroll, gone
  at the end of the list.
- **Pull to refresh** on main tabs: the system control in `accent`, one refresh at a time, no
  minimum time, a toast when it fails.
- **Threaded lists.** Items that belong to a parent open under it in place, joined by a 1.5
  `borderStrong` line: a spine from the parent's mark, a rounded elbow (radius 8) into each
  child, ending in the last child's curve. Child rows are one type step smaller, with no
  dividers; at most two levels under the parent. Tapping the line folds the branch, but the
  chevron stays. See `components/threaded-list.md`.
- **Selection mode.** A long press starts it; then a tap toggles a row. The selected row's own
  leading mark becomes a check of the same size (one spot on every row, nested rows too) on a
  `selection` fill; a fully selected group fills its whole card. A Selection bar takes the
  search box's place: close, "3 selected", the actions, Delete last. Deleting asks first,
  naming what goes and where ("Everything goes to Trash, where you can restore it.").

## Progress, achievements and locks

- **Goals with a deadline** are rows with a progress bar: count on the left ("4 of 7 days
  done"), time left on the right ("3 days left", "Ends today"). Toward a limit the bar turns
  `warning` from 80% and `negative` past it; toward a goal it stays `accent`. A few at a time
  (the reference app allows 3 running).
- **Medals** come in fixed bronze, silver and gold (the same in every palette, light and dark
  pairs in `components/medal.md`), earned at 1, 3 and 5 completions. Show every tier, earned or
  not, so the next step is visible; never take one back.
- **Locked options** (an option earned with a medal, or open only around a date) stay in the
  list: the preview dims, a small lock badge sits on its corner, and the hint says how to open
  it. Tapping explains instead of choosing. The option in use is never shown locked.
- **Kept by staying active**: an earned option can stay open for a window (30 days from the
  last completion in the reference app) and warns in `warning` from 7 days before it locks,
  where it is picked and in one line on the home screen. When it locks while in use, fall back
  to the default and say so once in a Notice sheet: the statement, then how to get it back.
- **Time-limited options** (seasonal looks) open some days before their date (25 in the
  reference app) and close after it; activity can keep them a little longer, with a cap.
  Before it opens, the hint says when ("Opens on 01/12").
- **Celebrate** once, in a sheet: a large medal, one line per thing earned, two buttons; no
  confetti.

## Key figures

Any number the user scans or compares: counts, totals, scores, prices, durations, percentages,
ratings.

- **Style**: figures role (800, or the palette's display face), tight tracking,
  `font-variant-numeric: tabular-nums lining-nums`, so columns line up and digits do not jump.
- **One line, never broken.** In a row the figure keeps its full width and the title next to
  it wraps instead.
- **Shrink, then compact.** Where width is fixed (tiles, the feature card), shrink the font down
  to a floor (32 -> 12 on the feature card, 18 -> 14 in tiles, 15 -> 12 in chips) and below the
  floor switch to a compact form: `1.5K`, `2.4M`, `3h 20m`.
- **Direction gets a sign and a color, both.** When a figure is a change or a difference, write
  the sign (`+12`, `-3`) and color it `positive` / `negative` (`onHeroPositive` /
  `onHeroNegative` on the feature card); zero or no direction stays `text` / `neutral`. Never
  color without the sign, never parentheses for negatives.
- Plain figures without a direction (a count, a total, a time) are `text`, not green.
- A rate gets its unit right after it on the same baseline: figure 18, "/week" 12 medium
  `muted`, 2 apart.
- **Hidden values** (an eye button in the App header): totals and planned figures become
  "••••••" with no sign or sign color, and every line keeps its height. Figures of single
  records stay (list rows, a calendar day). Charts keep their bars and percentages and hide
  their figures. Buttons that would explain or reveal a hidden total (a "?" beside it, its long
  press) leave while hidden, and their open sheets close.
- Name the unit once in the label ("Time spent / hours") and drop it from the figures, or keep
  it short after the number ("45 min").
- Group digits and write decimals the way the user's language does (`1,250.5` in English,
  `1.250,5` in Vietnamese or German). Use the platform's number formatting with the active
  language, not a hard-coded format.
- Uncertain figures: `≈ 40`; unknown: `?`.
- A badge on the row's icon tile can repeat the direction (`+` or `-` on the status color).

## Large text

- Users enlarge the system font; layouts must grow, not clip.
- Use **min-height**, never fixed height, for buttons, chips, rows and fields. Fixed sizes only
  for icon-only things (icon buttons, avatars, badges).
- Labels wrap to a second line instead of shrinking: buttons and segments allow 2 lines; pill
  buttons get vertical padding that only shows once they wrap.
- Titles in rows and section headers allow 2 lines; header titles 1 line with an ellipsis.
- List rows top-align their leading icon or avatar with the title, so a wrapped title or
  subtitle never pulls it away; only an end chevron or switch is centered vertically.
- Chips: max width 100%, the label ends in "…" inside the padding, the icon never shrinks.
- Only key figures shrink to fit (with a floor and a compact fallback).
- Fixed artwork that is not text (cards drawn like physical objects, QR codes) may opt out of
  font scaling.

## Long strings and translation

- Design every label for the **longest supported language**. Test at 360 with that language
  and with enlarged system text. Vietnamese, German, Finnish or French are good stress tests:
  often 20-40% longer than English, and Vietnamese stacks diacritics (ễ, ặ, ở).
- Line heights must leave room for diacritics above and below. Where a text box is tight
  (fixed line height, Android font padding off), give it the mark room in `tokens.md`
  ("Room for marks"): a little padding above and below inside the text, taken back with
  negative margins so the layout does not move. Number-only text needs none.
- Two side-by-side buttons with long labels wrap to 2 lines; the icon drops out so the label
  stays centered.
- Do not uppercase body copy. UPPERCASE only for short 11px caption labels; uppercase text must
  keep its accents.
- Plurals differ by language (some have none, some several forms): write strings with a count
  placeholder (`{{count}} items`) and per-language plural forms; never glue translated words
  together.
- Initials for avatars: pick the letter the language's naming order calls for (for Vietnamese
  names, the first letter of the last word) and keep accented letters whole.
- Dates follow the user's language and region (`06/12/2026` day-first, `Dec 6, 2026`); use the
  platform's date formatting.

Reference: IOMoney `src/shared/ui/layout.tsx`, `src/shared/ui/sheets.tsx`,
`src/shared/ui/fitText.tsx`, its add-entry form `EditorModal.tsx` (the form rhythm), an editor
sheet in `AccountsScreen.tsx` (scan row, fold row), `DebtEditorModal.tsx` (essentials first,
options line), `src/domain/navigation.ts` (the history), `src/shared/scrollReveal.ts` and
`src/shared/ui/collapsingHeader.tsx` (the header block), `src/shared/ui/tree.tsx` (threads),
`src/domain/rewards.ts` and `src/domain/themeEvents.ts` (medals, locks, time-limited options).
