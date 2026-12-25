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
| brand | A known brand's glyph (56% of the tile) on a soft tint of the brand color. The glyph keeps the brand color, moved toward `text` only as far as it takes to reach 3:1 on the tint, in light and dark. |
| letters | No brand known: 1–3 letters (38% of the tile, extra-bold) in a label-palette color hashed from the name, on its tint. Never a hand-drawn logo. Brand and letters tiles use radius `md` 12. |
| stack | Several items in a summary line: up to 3 tiles of 22, each tucked 7 under the one before, the first on top, each on a 2px `surface` ring. No "+N": the count is written in the text beside the stack ("5 clubs"). Only items that count (active ones). |
| logo plate | A provider's own logo on a white plate, the same in every theme: about 1.9 : 1, radius 26% of its height, 1px `border`; letters in the brand's color when no logo is bundled. In rows it takes a box as wide as the plate (see List row). |

## Sizes

| Size | Spec |
|---|---|
| 22 | Stack in a summary line |
| 26 / 32 | Child rows, to-do rows |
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
- **Do:** Check a brand glyph's contrast on its tint and move it toward the text color only as far as needed.
- **Don't:** Use translucent fills; they let decoration show through.
- **Don't:** Draw a brand's logo by hand: use the brand's published glyph, or letters.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div style="display:flex;gap:16px;align-items:center">
  <span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-1)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-sprout"/></svg></span>
  <span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-3)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-book"/></svg><span class="ds-icon-tile__badge" style="background:var(--ds-positive)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg></span></span>
  <span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-6)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-music"/></svg><span class="ds-icon-tile__badge" style="background:var(--ds-negative)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-minus"/></svg></span></span>
  <span class="ds-icon-tile ds-icon-tile--round" style="--ds-tile-color:var(--ds-label-8)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-people"/></svg></span>
  <span class="ds-icon-tile ds-icon-tile--28" style="--ds-tile-color:var(--ds-label-9)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-home"/></svg></span>
  <span class="ds-icon-tile ds-icon-tile--letters" style="--ds-tile-color:var(--ds-label-5)" aria-hidden="true">NS</span>
</div>
<div class="ds-icon-stack-line" style="margin-top:16px"><span class="ds-icon-stack" aria-hidden="true"><span class="ds-icon-tile ds-icon-tile--22" style="--ds-tile-color:var(--ds-label-1)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-book"/></svg></span><span class="ds-icon-tile ds-icon-tile--22" style="--ds-tile-color:var(--ds-label-6)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-music"/></svg></span><span class="ds-icon-tile ds-icon-tile--22" style="--ds-tile-color:var(--ds-label-3)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-sprout"/></svg></span></span><span>5 clubs</span></div>
```

## React Native

```tsx
<IconTile icon="book" color={labelColor("Reading")} badge="check" badgeTone="positive" />
```

Reference: IOMoney src/shared/ui/ledger.tsx (CategoryIcon), src/theme/color.ts (softTint, contrastRatio), src/features/**/brandIconLook.tsx (BrandTile, readableGlyph), src/features/**/BankMark.tsx (BankPlate, BankMark).
