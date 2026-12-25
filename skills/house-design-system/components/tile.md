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
| choice tile | A pickable option with a preview (a look, a layout): radius `lg`, 1.5px `border`, `surface`, a 64 × 56 preview (radius `md`), the name, and a hint line under it (icon 14, 3 down so it sits on the first line, gap 4, 12 medium `muted`). Chosen: 1.5px `accent` border on `selection` with a 26 round `accent` check. Locked: see below. |
| locked | An option that has to be earned or is not open yet: a 22 round lock badge on the preview's top-right corner (at −5; `surfaceRaised`, 1px `borderStrong`, `lock` 12 `subtle`); only the preview dims to `opacity.dimmed` 0.6, the name and hint stay full strength. The hint says how to open it ("Complete 3 reading goals to unlock", with an `award` icon in the medal's metal; "Opens on 01/12" with a `calendar` icon in `subtle`). Tapping it opens a help sheet that explains, instead of choosing it. The option in use is never shown locked. |
| about to lock | An earned option kept by staying active: the hint turns `warning` with a `clock` icon ("Keep it: complete a goal within 5 days") from 7 days before it locks. An option open for a limited time says until when, in `accent` with a `calendar` icon ("Open until 26/12"), with a second `muted` line on how to keep it longer. |

## Sizes

| Size | Spec |
|---|---|
| tile | 2 per row |
| stat | 3 per row, wraps |
| choice | preview 64 × 56 |

## States

| State | Look and behaviour |
|---|---|
| default | Static. |
| pressed | Tappable tiles: opacity 0.85. |
| focus | Web: accent ring. |
| disabled | Locked choice tile: dims its preview only, stays tappable to explain. |
| loading | Figure shows "—" until loaded (house default). |
| error | Not applicable. |
| selected | Choice tile: 1.5px `accent` border on `selection` + 26 check. Other tiles: 1px `accent` border (house default). |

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
- Choice tiles are radio buttons; a locked one is marked disabled and its hint is part of its name. A "?" Help button beside a locked or time-limited option explains the rule.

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
<div class="ds-choice-grid" role="radiogroup" aria-label="Look">
  <button class="ds-choice is-selected" role="radio" aria-checked="true"><span class="ds-choice__preview" style="background:linear-gradient(135deg,var(--ds-hero-start),var(--ds-hero-end))"></span><span class="ds-choice__check"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg></span><span class="ds-choice__name">Calm</span><span class="ds-choice__hint"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-palette"/></svg><span>Always open</span></span></button>
  <button class="ds-choice is-locked" role="radio" aria-checked="false" aria-disabled="true"><span class="ds-choice__swatch"><span class="ds-choice__preview" style="background:linear-gradient(135deg,var(--ds-label-3),var(--ds-label-6))"></span><span class="ds-choice__lock"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-lock"/></svg></span></span><span class="ds-choice__name">Sunrise</span><span class="ds-choice__hint"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-award"/></svg><span>Complete 3 reading goals to unlock</span></span></button>
  <button class="ds-choice" role="radio" aria-checked="false"><span class="ds-choice__preview" style="background:linear-gradient(135deg,var(--ds-label-8),var(--ds-label-2))"></span><span class="ds-choice__name">Forest</span><span class="ds-choice__hint is-warning"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-clock"/></svg><span>Keep it: complete a goal within 5 days</span></span></button>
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
