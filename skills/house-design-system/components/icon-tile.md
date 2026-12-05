# Icon tile

**Group:** Display · [All components](README.md)

A rounded square (or circle) tinted with a solid soft mix of a color, holding a glyph in that color, with an optional state badge.

## When to use

- Leading visual of list rows, select values and menus.
- A label's color identity (from the label palette).

## When not to use

- Decoration with no meaning.

## Anatomy

- Tile: 40 (42 in rows and forms), radius `md + 2` 14
- Background: color mixed 12% over `surface` (20% dark), solid
- Glyph: ~52% of the tile (min 18), the color itself
- Badge (optional): 18 circle, 2px `badgeRing`, bottom-right at -4, glyph 11 stroke 2.6 in `onSignal` on a status color
- In a row: top-aligned with the title, never centered on the row

## Variants

| Variant | Description |
|---|---|
| square | Default. |
| round | Avatars, menu icons, tile icons. |
| small (28) | Inside select values. |

## Sizes

| Size | Spec |
|---|---|
| 28 | Select leading |
| 40 / 42 | Rows |
| 34 / 36 / 38 | Round icons in tiles, menus, callouts |

## States

| State | Look and behaviour |
|---|---|
| default | Tinted. |
| pressed | Not applicable (the row handles it). |
| focus | Not applicable. |
| disabled | Inherits row opacity. |
| loading | Not applicable. |
| error | Badge in `negative` or `danger`. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `icon` | `IconName` | — |  |
| `color` | `string` | colors.accent | Usually from labelPalette |
| `size` | `number` | 42 |  |
| `shape` | `'square' \| 'round'` | 'square' |  |
| `badge` | `IconName` | — |  |
| `badgeTone` | `'positive' \| 'negative' \| 'warning' \| 'tertiary' \| 'accent'` | 'accent' |  |

## Tokens

`labelPalette`, `surface`, `tint 12/20%`, `badgeRing`, `onSignal`, `radius.md`

## Accessibility

- Decorative (`aria-hidden`) unless the badge carries state not said in text; then add it to the row's name.

## Do and don't

- **Do:** Pick the color by hashing the label so it stays stable.
- **Don't:** Use translucent fills; they let decoration show through.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div style="display:flex;gap:16px;align-items:center">
  <span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-1)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-sprout"/></svg></span>
  <span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-3)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-book"/></svg><span class="ds-icon-tile__badge" style="background:var(--ds-positive)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg></span></span>
  <span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-6)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-music"/></svg><span class="ds-icon-tile__badge" style="background:var(--ds-negative)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-minus"/></svg></span></span>
  <span class="ds-icon-tile ds-icon-tile--round" style="--ds-tile-color:var(--ds-label-8)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-people"/></svg></span>
  <span class="ds-icon-tile ds-icon-tile--28" style="--ds-tile-color:var(--ds-label-9)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-home"/></svg></span>
</div>
```

## React Native

```tsx
<IconTile icon="book" color={labelColor("Reading")} badge="check" badgeTone="positive" />
```

Reference: IOMoney src/shared/ui/ledger.tsx (CategoryIcon), src/theme/color.ts (softTint).
