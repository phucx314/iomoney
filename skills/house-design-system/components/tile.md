# Tile

**Group:** Display · [All components](README.md)

Small figure blocks: Tiles (two per row, on `surface`) and Stat tiles (three per row, on `surfaceSoft`).

## When to use

- A few key figures side by side under the feature card or inside a card.

## When not to use

- Long text or lists inside a tile.

## Anatomy

- Tile: min height 104, `flexBasis 45%`, gap 12, radius `card`, 1px `border`, `surface`, padding `space.inset` (14), `shadow.card`
- Tile header: 34 round tinted icon (18) + label 12 bold `muted` (2 lines)
- Tile figure: 18, tone color, one line (shrinks to 14, then compact)
- Stat tile: min height 72, `flexBasis 30%`, gap 8, radius `lg`, `surfaceSoft`, padding 12; figure 20 over UPPERCASE caption

## Variants

| Variant | Description |
|---|---|
| tile | With icon and tone. |
| stat tile | Compact, inside cards. |

## Sizes

| Size | Spec |
|---|---|
| tile | 2 per row |
| stat | 3 per row, wraps |

## States

| State | Look and behaviour |
|---|---|
| default | Static. |
| pressed | Tappable tiles: opacity 0.85. |
| focus | Web: accent ring. |
| disabled | Not applicable. |
| loading | Figure shows "—" until loaded (house default). |
| error | Not applicable. |
| selected | 1px `accent` border (house default). |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `label` | `string` | — |  |
| `value` | `string` | — |  |
| `icon` | `IconName` | — | Tile only |
| `tone` | `'positive' \| 'negative' \| 'warning' \| 'neutral' \| 'tertiary'` | 'neutral' |  |
| `onPress` | `() => void` | — |  |

## Tokens

`surface`, `surfaceSoft`, `border`, `muted`, `status colors`, `radius.card`, `radius.lg`, `shadow.card`

## Accessibility

- Read label then value; tappable tiles are buttons.

## Do and don't

- **Do:** Use the tone color only when the figure has a meaning (overdue, done).
- **Don't:** Let a figure wrap to two lines.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-tile-grid">
  <button class="ds-tile"><span class="ds-tile__head"><span class="ds-tile__icon" style="background:var(--ds-positive-soft);color:var(--ds-positive)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check-done"/></svg></span><span class="ds-tile__label">Done this week</span></span><span class="ds-figure ds-tile__value ds-figure--positive">24</span></button>
  <button class="ds-tile"><span class="ds-tile__head"><span class="ds-tile__icon" style="background:var(--ds-negative-soft);color:var(--ds-negative)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-alert"/></svg></span><span class="ds-tile__label">Overdue</span></span><span class="ds-figure ds-tile__value ds-figure--negative">3</span></button>
</div>
<div class="ds-stat-row">
  <div class="ds-stat"><span class="ds-figure ds-stat__value">18</span><span class="ds-stat__label">Open</span></div>
  <div class="ds-stat"><span class="ds-figure ds-stat__value">6h</span><span class="ds-stat__label">Focus</span></div>
  <div class="ds-stat"><span class="ds-figure ds-stat__value">92%</span><span class="ds-stat__label">On time</span></div>
</div>
```

## React Native

```tsx
<TileGrid>
  <Tile icon="check-done" label="Done this week" value="24" tone="positive" />
  <Tile icon="alert" label="Overdue" value="3" tone="negative" onPress={showOverdue} />
</TileGrid>
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Loading and selected looks.

Reference: IOMoney src/shared/ui/ledger.tsx (Metric, MetricGrid), src/shared/ui/layout.tsx (StatTile, StatRow).
