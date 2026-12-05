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

## Sizes

| Size | Spec |
|---|---|
| default | 8 |

## States

| State | Look and behaviour |
|---|---|
| default | Fill at the ratio. |
| pressed | Not applicable. |
| focus | Not applicable. |
| disabled | Not applicable. |
| loading | Indeterminate variant. |
| error | Fill in `negative` when over a limit. |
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
- **Don't:** Use it without a label.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-card">
  <div style="display:flex;justify-content:space-between"><b>Weekly goal</b><span class="ds-figure">12 / 18</span></div>
  <div class="ds-progress" role="progressbar" aria-valuenow="67" aria-valuemin="0" aria-valuemax="100"><div class="ds-progress__bar" style="width:67%"></div></div>
  <div class="ds-progress"><div class="ds-progress__bar" style="width:100%;--ds-progress-color:var(--ds-negative)"></div></div>
  <div class="ds-progress is-indeterminate" role="progressbar" aria-label="Loading"><div class="ds-progress__bar"></div></div>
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
