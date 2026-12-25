# Pill and tag

**Group:** Display · [All components](README.md)

Read-only labels: a status pill (colored text on its soft tint) and a quieter row tag (icon + text on `surfaceSoft`).

## When to use

- Status of an item (Done, Overdue, Shared).
- Extra facts under a row title (Weekly, Upcoming).

## When not to use

- Anything tappable: use Chip or Pill button.

## Anatomy

- Status pill: min height 24, round, padding 0 x 10, icon 12 + caption 11 bold, tone color on its tint
- Row tag: padding 1 x 6, round, `surfaceSoft`, 1px `border`, icon 11 in the tone color + 11 bold `subtle`
- Tag row: wrap, gap 4, 4 above

## Variants

| Variant | Description |
|---|---|
| pill: positive / negative / warning / info / tertiary / neutral |  |
| tag |  |
| due line | A date that gets closer, with its icon always shown (`clock` 14, or `repeat` when the item waits for the user's answer; gap 4; text 12 medium, up to 2 lines): later than 7 days, `muted`; within 7 days, icon and text in `warning`; within a day, or waiting for an answer, icon and text together become a small `warningSoft` tag (round, padding 2 × 8, bold text, aligned to the start). Under a card's summary it sits below a 1px `divider` with 12 above and below. Dates keep their year when it is not this year ("16/11/2027"); "today" and "tomorrow" are words. |
| state line | A to-do row's meta that says how late it is, in words and color, no tag and no icon: past due "3 days overdue" in `dangerText` bold; "Due today" in `warning` bold; "Due in 2 days · 17/11" in `muted`; elsewhere "Due on 17/11". Sort past due first (most days late on top), then today, then soon by date. |

## Sizes

| Size | Spec |
|---|---|
| pill | 24 |
| tag | ~17 |
| due line | one or two meta lines; the tag ~20 |

## States

| State | Look and behaviour |
|---|---|
| default | Static. |
| pressed | Not applicable. |
| focus | Not applicable. |
| disabled | Not applicable. |
| loading | Not applicable. |
| error | Use the negative or danger tone. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `label` | `string` | — |  |
| `tone` | `'positive' \| 'negative' \| 'warning' \| 'info' \| 'tertiary' \| 'neutral' \| 'accent'` | 'accent' |  |
| `icon` | `IconName` | — |  |

## Tokens

`status colors`, `tint`, `surfaceSoft`, `border`, `subtle`, `text.caption`

## Accessibility

- Plain text; never rely on its color alone.

## Do and don't

- **Do:** One or two words.
- **Do:** Status of something with a lifecycle (a membership, a booking, a trial): active `positive`, trial `warning`, ending `negative`, paused and ended `neutral`. Take the role's own pair (`positiveSoft`, `warningSoft`, `negativeSoft`, `neutralSoft` under the role color), not a tint computed in the screen.
- **Do:** Use the shared Pill: a screen-made badge drifts in height and padding.
- **Don't:** Uppercase pill text.
- **Don't:** Grey a status with `muted` on a tint of `muted`: it reads under 4.5:1 in light palettes; `neutral` on `neutralSoft` is the quiet pair.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-stack">
<div class="ds-card ds-card--list">
  <div class="ds-row"><span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-4)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-book"/></svg></span><div class="ds-row__body"><div class="ds-row__title">Book club</div><div class="ds-due ds-due--now"><svg class="ds-icon ds-icon--14" aria-hidden="true"><use href="#ds-icon-clock"/></svg><span>Due tomorrow</span></div></div></div>
  <div class="ds-row"><span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-7)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-music"/></svg></span><div class="ds-row__body"><div class="ds-row__title">Music lessons</div><div class="ds-due ds-due--soon"><svg class="ds-icon ds-icon--14" aria-hidden="true"><use href="#ds-icon-clock"/></svg><span>Due in 5 days</span></div></div></div>
  <div class="ds-row"><span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-2)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-sprout"/></svg></span><div class="ds-row__body"><div class="ds-row__title">Garden plot</div><div class="ds-due"><svg class="ds-icon ds-icon--14" aria-hidden="true"><use href="#ds-icon-clock"/></svg><span>Due 16/11/2027</span></div></div></div>
  <div class="ds-row"><span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-9)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-people"/></svg></span><div class="ds-row__body"><div class="ds-row__title">Choir</div><div class="ds-due ds-due--now"><svg class="ds-icon ds-icon--14" aria-hidden="true"><use href="#ds-icon-repeat"/></svg><span>Choir renewed: did you sign up?</span></div></div></div>
</div>
<div style="display:flex;flex-wrap:wrap;gap:8px">
  <span class="ds-pill ds-pill--positive"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg>Done</span>
  <span class="ds-pill ds-pill--negative">Overdue</span>
  <span class="ds-pill ds-pill--warning">Due soon</span>
  <span class="ds-pill ds-pill--info">In review</span>
  <span class="ds-pill ds-pill--tertiary"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-people"/></svg>Shared</span>
  <span class="ds-pill ds-pill--neutral">Draft</span>
</div>
<div class="ds-tag-row">
  <span class="ds-tag"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-repeat"/></svg>Weekly</span>
  <span class="ds-tag" style="--ds-tag-color:var(--ds-warning)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-calendar"/></svg>Upcoming</span>
  <span class="ds-tag" style="--ds-tag-color:var(--ds-subtle)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-lock"/></svg>Private</span>
</div>
</div>
```

## React Native

```tsx
<Pill tone="positive" icon="check" label="Done" />
<Tag icon="repeat" label="Weekly" color={theme.colors.accent} />
<DueLine date={dueOn} today={today} text={dueText} />
```

Reference: IOMoney src/shared/ui/layout.tsx (Pill), src/shared/ui/ledger.tsx (row Tag).
