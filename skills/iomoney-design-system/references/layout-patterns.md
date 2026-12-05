# Layout and patterns

Sources: `src/shared/ui/layout.tsx` (ScrollScreen, SectionHeader), `src/shared/ui/sheets.tsx`
(PageModal), `src/features/ledger/screens/EditorModal.tsx` (add-transaction form),
`src/shared/format.ts` (money), `src/shared/ui/fitText.tsx`, `src/shared/ui/common.ts`.

## The 360 grid

Design for a **360px-wide** phone first (the narrowest common Android width); everything must
fit there without horizontal scroll or clipped amounts. Wider screens get the same column.

```
|16|           328 content            |16|
```

- Screen side padding `lg` 16; content column 328 at 360.
- Scroll pages: 12 on top under the header, `pageBottom` 112 (+ safe area) at the bottom so the
  floating tab bar never hides the last item.
- Cards stack with 12 (`spaced`) or 20 (`spacedLarge`) between them; form pages use 16.
- Section header: 24 above, 12 below (8 above the first one).
- Two-up tiles (metrics, hero flow chips): half width each with gap 12 (8 inside the hero).
  Three-up stat tiles: `flexBasis 30%`, gap 8, wrap when they do not fit.
- On a wide web layout, keep a single centered column (max about 480-560px) for app-like
  screens rather than stretching cards. (Not in the app code: the app is phone-only.)

Vertical rhythm on a typical main screen at 360:

```
App header 64
  12
Hero card (min 210)
  24  Section header (ornament 20 + title 18/24 + pill button)
  12
List card (rows of min 76, 1px dividers)
  ...
  112 bottom padding, tab bar floating over it
```

## Forms

The add-transaction form is the reference. Every form follows it.

- Page: full-page modal, content padding 8 top / 16 sides, **16 between cards**.
- Fields are grouped into cards by topic (amount + note + date; category; account + event;
  options). Each card has padding 16 and **gap 12 between its children**.
- Inside a field, the **label sits 6 above its control** (`xs + 2`).
- So, from the bottom of one control to the next field's label: **12**. Never put a label
  directly under the control above it, and never more than one card gap.
- A group heading (field label used as a heading over several fields) sits 8 above its first
  field; the fields under it keep 12 between them.
- Hints sit 4 under the control, in 12/17 `muted`; an error replaces the hint.
- A checkbox row (min height 52) counts as one field in the 12 rhythm.
- Suggestion chips go right under the field they fill, inside the same 12 rhythm.
- Sticky footer: Cancel (secondary) + Save (primary), equal width, gap 12.

```
Card ┌───────────────────────────────┐
 16  │ Amount                         │  label 12 bold subtle
     │   6                            │
     │ [ - | 1,250,000            ]   │  56 high
     │   4                            │
     │ Use the sign button ...        │  hint 12/17 muted
     │   12                           │
     │ Note                           │
     │   6                            │
     │ [ What was it for?         ]   │  48 high
     │   12                           │
     │ Date                           │
     │   6                            │
     │ [ 12/11/2026          (cal) ]  │
 16  └───────────────────────────────┘
       16
Card ┌ ...
```

## Money amounts

- **Font**: numeric role (800 weight, or Playfair 700 in luxury), tight tracking,
  `font-variant-numeric: tabular-nums lining-nums`.
- **Sign and color** go together:

| Kind | Text | Color |
|---|---|---|
| Income | `+1,250,000 VND` | `income` |
| Expense | `-85,000 VND` | `expense` |
| Zero / neutral total | `0 VND` | `neutral` (or `text`) |
| Money owed to you (receivable) | sign by direction | `debtReceivable` |
| Money you owe (payable) | sign by direction | `debtPayable` |
| On the hero gradient | signed | `onHeroPositive` / `onHeroNegative` / `onHero` for 0 |

- The sign is always written: `+` for income, `-` for expense. Never use color alone and never
  parentheses for negatives.
- Number grouping follows the language: English `1,250,000 VND`; Vietnamese `1.250.000đ`
  (dot groups, `đ` attached). Short form for charts and tight places: `1.5M` / `300K` in
  English, `1,5tr` / `300k` in Vietnamese.
- Where the currency is named once in a label ("Net cashflow / VND"), amounts drop the suffix:
  `+1,250,000`.
- Uncertain amounts: `≈ 500,000 VND?`; unknown: `? VND` / `?đ`.
- In a row, the amount never wraps or shrinks; the title next to it wraps instead.
- In tiles and the hero, an amount stays on **one line**: shrink the font down to a floor
  (hero 32 -> 12, metric 18 -> 14, flow chip 15 -> 12), and below the floor switch to the
  compact form. Never let an amount break mid-number.
- Category/flow badge on the row icon repeats the direction: `+` badge in `income`, `-` badge
  in `expense`, arrow badges for debts.

## Large text

- Users can raise the system font size; layouts must grow, not clip.
- Use **min-height**, never fixed height, for buttons, chips, rows and fields. Fixed heights
  appear only on icon-only things (icon buttons, avatars, badges).
- Labels wrap to a second line rather than shrink: buttons and segments allow 2 lines; pill
  buttons get vertical padding that only shows once they wrap.
- Titles in rows and section headers allow 2 lines; header titles 1 line with ellipsis.
- Chips: max width 100%, the label ends in "…" inside the padding, the icon never shrinks.
- Only amounts shrink to fit (with a floor and a compact fallback, as above).
- Fixed artwork that is not text (bank cards, QR cards) may opt out of font scaling.

## Long strings (English and Vietnamese)

The app ships English (default) and Vietnamese. Vietnamese is often 20-40% longer and uses
stacked diacritics (ễ, ặ, ở), so:

- Design every label for the longer language. Test at 360 with both.
- Line heights must leave room for diacritics above and below; do not crop text boxes tightly.
- Two side-by-side buttons with long labels ("Trả 1.500.000đ" style) wrap to 2 lines; the icon
  drops out so the label stays centered.
- Do not uppercase body copy. UPPERCASE is only for short caption labels (11 bold, wide
  tracking); Vietnamese uppercase must keep its accents.
- Plurals: English has one/other forms; Vietnamese has no plural. Write strings with a count
  placeholder (`{{count}} records`) instead of concatenating words.
- Names and initials: take the initial from the **last** word of a Vietnamese name, and keep the
  accented letter whole.
