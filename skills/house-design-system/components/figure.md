# Figure

**Group:** Display · [All components](README.md)

A key number: 800 weight, tabular lining numerals, tight tracking, one line. Shrinks to fit a fixed width, then switches to a compact form.

## When to use

- Counts, totals, scores, durations, prices anywhere they are scanned or compared.

## When not to use

- Numbers inside sentences (dates, versions): plain text.

## Anatomy

- Text: figures font (display face, weight 800), `tabular-nums lining-nums`, tracking tight
- Sizes: 14 (rows), 15 (chips), 18 (tiles), 20 (stats, inputs), 32 (feature card)
- Fit: shrink down to a floor (32→12, 18→14, 15→12), then show the compact fallback (1.5K, 2.4M)

## Variants

| Variant | Description |
|---|---|
| plain | `text`. |
| positive / negative | Signed, in `positive` / `negative`. |
| neutral / warning |  |
| hidden | When the user hides values: "••••••" (six dots) in a neutral color (`muted` on surfaces, `onHero` on the feature card), no sign and no sign color. The line keeps its height and the fit does not shrink the mask. Counts, names and dates stay. Inside a line colored by its state ("3 days overdue · ••••••") the mask takes the line's color: it says the date, not the figure. |
| with unit | A figure and its unit on one baseline: figure 18, then "/week" 12 medium `muted`, 2 after it. |

## Sizes

| Size | Spec |
|---|---|
| 14 / 15 / 18 / 20 / 32 | see anatomy |

## States

| State | Look and behaviour |
|---|---|
| default | One line. |
| pressed | Not applicable. |
| focus | Not applicable. |
| disabled | Not applicable. |
| loading | "—" placeholder (house default). |
| error | Not applicable. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `value` | `string` | — | Already formatted |
| `compact` | `string` | — | Fallback below the floor |
| `size` | `number` | 14 |  |
| `minSize` | `number` | — | Floor |
| `tone` | `'plain' \| 'positive' \| 'negative' \| 'neutral' \| 'warning'` | 'plain' |  |
| `masked` | `boolean` | false | Shows the mask |

## Tokens

`font display`, `tracking.tight`, `positive`, `negative`, `muted`, `text sizes`

## Accessibility

- Screen readers get the full value (`aria-label`) when the compact form is shown.

## Do and don't

- **Do:** Write the sign whenever there is a direction.
- **Do:** Hide every value on a screen together, and keep the layout still while hidden.
- **Do:** Hide totals and planned figures; keep the figures of single records (list rows, a calendar day): they are what the user is checking.
- **Do:** In charts, hide the figures (labels, sums, figures inside sentences) and keep the bars and percentages.
- **Do:** While hidden, leave out the buttons that would explain or reveal a hidden total (a "?" beside it, a long press) and close their open sheets.
- **Do:** Read a hidden value as "hidden" to screen readers, not as dots.
- **Don't:** Color without a sign; break a figure across lines.
- **Don't:** Leave a sign or a green/red color on a hidden value: it gives the figure away.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div style="display:flex;flex-direction:column;gap:8px">
  <span class="ds-figure ds-figure--hero">1,248</span>
  <span class="ds-figure ds-figure--md ds-figure--positive">+12</span>
  <span class="ds-figure ds-figure--md ds-figure--negative">-3</span>
  <span class="ds-figure" aria-label="2,431,800 views">2.4M</span>
  <span class="ds-figure-unit"><span class="ds-figure ds-figure--md">3h 20m</span><span class="ds-figure-unit__unit">/week</span></span>
</div>
```

## React Native

```tsx
<FitText text={format(total)} fallback={compact(total)} size={32} minSize={12} style={styles.figure} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Loading placeholder.

Reference: IOMoney src/shared/ui/fitText.tsx (FitText), src/shared/ui/common.ts (figure styles), src/shared/format.ts (maskAmount, AMOUNT_MASK), src/shared/ui/ledger.tsx (Metric masked).
