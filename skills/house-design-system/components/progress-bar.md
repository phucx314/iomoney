# Progress bar

**Group:** Display · [All components](README.md)

An 8px rounded track filled to a ratio, in a tone color.

## When to use

- Progress toward a goal or limit inside a card or row.

## When not to use

- Exact comparisons between many items: use a chart.

## Anatomy

- Track: height 8, round, `control`, 8 above
- Fill: same height and radius, tone color, width = ratio (0-100%)

## Variants

| Variant | Description |
|---|---|
| determinate |  |
| indeterminate | A 35% bar sliding across (house default). |
| goal row | A goal with a deadline as a row: tinted Icon tile 36 (40 on its own screen, radius `md`) in the bar's tone, top-aligned, gap 12; the text column (gap 4) holds the title, the bar, then a meta line (gap 8): the count on the left ("4 of 7 days done", "120 of 200 pages read"), the time left on the right ("3 days left", "Ends today"). A 34 `close` icon button in `muted` stops it. Finished goals drop the bar: a `positive` check-circle tile with "Completed 14/11/2026", or a `muted` tile with "Stopped" / "Not completed · ended 14/11/2026". |
| thin | 6 in a parent row, 4 in a child row (Threaded list). |

## Sizes

| Size | Spec |
|---|---|
| default | 8 |
| thin | 6 / 4 |

## States

| State | Look and behaviour |
|---|---|
| default | Fill at the ratio, in `accent`. |
| pressed | Not applicable. |
| focus | Not applicable. |
| disabled | Not applicable. |
| loading | Indeterminate variant. |
| error | Toward a limit: `warning` from 80%, `negative` over it or when the goal failed. Toward a goal (days done, pages read) it stays `accent`. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `ratio` | `number (0-1)` | — | Clamped |
| `color` | `string` | colors.accent |  |
| `indeterminate` | `boolean` | false |  |

## Tokens

`control`, `accent`, `status colors`, `radius.round`

## Accessibility

- `role="progressbar"` with `aria-valuenow/min/max`, and the figure in text nearby.

## Do and don't

- **Do:** Pair it with the figure ("12 of 18").
- **Do:** Give the tile the bar's tone, so the state reads from the start of the row.
- **Don't:** Use it without a label.
- **Don't:** Draw a ring for the same thing: one progress shape everywhere.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-card">
  <div style="display:flex;justify-content:space-between"><b>Weekly goal</b><span class="ds-figure">12 / 18</span></div>
  <div class="ds-progress" role="progressbar" aria-valuenow="67" aria-valuemin="0" aria-valuemax="100"><div class="ds-progress__bar" style="width:67%"></div></div>
  <div class="ds-progress"><div class="ds-progress__bar" style="width:100%;--ds-progress-color:var(--ds-negative)"></div></div>
  <div class="ds-progress is-indeterminate" role="progressbar" aria-label="Loading"><div class="ds-progress__bar"></div></div>
</div>
<div class="ds-card ds-card--rows">
  <div class="ds-goal"><span class="ds-icon-tile ds-icon-tile--36" style="--ds-tile-color:var(--ds-accent)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-book"/></svg></span>
    <div class="ds-goal__body"><span class="ds-row__title">Read every evening</span><div class="ds-progress" role="progressbar" aria-valuenow="57" aria-valuemin="0" aria-valuemax="100"><div class="ds-progress__bar" style="width:57%"></div></div><div class="ds-goal__meta"><span>4 of 7 days done</span><span>3 days left</span></div></div></div>
  <div class="ds-goal"><span class="ds-icon-tile ds-icon-tile--36" style="--ds-tile-color:var(--ds-warning)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-speedometer"/></svg></span>
    <div class="ds-goal__body"><span class="ds-row__title">Screen time under 10 hours</span><div class="ds-progress" role="progressbar" aria-valuenow="86" aria-valuemin="0" aria-valuemax="100"><div class="ds-progress__bar" style="width:86%;--ds-progress-color:var(--ds-warning)"></div></div><div class="ds-goal__meta"><span>8.6 of 10 hours used</span><span>Ends today</span></div></div></div>
</div>
```

## React Native

```tsx
<ProgressBar ratio={12 / 18} color={theme.colors.accent} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Indeterminate variant.

Reference: IOMoney src/shared/ui/layout.tsx (ProgressBar).
