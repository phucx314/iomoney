# Avatar

**Group:** Display · [All components](README.md)

A round image, initial or icon that stands for a person or account.

## When to use

- The user in the app header (46).
- People in list rows (40-42).

## When not to use

- Things that are not people or accounts: use Icon tile.

## Anatomy

- Circle: 46 (header), 40-42 (rows), 96 (profile)
- Photo cover, or the initial (extra-bold, ~42% of the size) in the person's color on its soft tint, or a person icon
- Picker ring: 4 padding + 2px `accent` border around the selected avatar
- In a row: top-aligned with the title, like an icon tile

## Variants

| Variant | Description |
|---|---|
| photo |  |
| initial | First letter of the right name part (for Vietnamese names, the last word). |
| icon | Person or organization glyph. |

## Sizes

| Size | Spec |
|---|---|
| 40 | rows |
| 46 | header |
| 96 | profile / picker preview |

## States

| State | Look and behaviour |
|---|---|
| default | As the variant. |
| pressed | Header avatar button: opacity 0.7. |
| focus | Web: accent ring. |
| disabled | Not applicable. |
| loading | Soft tint without content. |
| error | Fallback to initial or icon when the image fails. |
| selected | Picker: accent ring. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `name` | `string` | — | For the initial and the accessible name |
| `image` | `string` | — | URL / uri |
| `icon` | `IconName` | 'person' |  |
| `color` | `string` | labelPalette(name) |  |
| `size` | `number` | 46 |  |

## Tokens

`labelPalette`, `surface`, `tint`, `accent`, `radius.round`

## Accessibility

- `alt` = the person's name, or empty when the name is next to it.

## Do and don't

- **Do:** Keep accented initials whole (Ứ, Ê).
- **Don't:** Crop faces with a square radius.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div style="display:flex;gap:16px;align-items:center">
  <span class="ds-avatar" style="--ds-avatar-color:var(--ds-label-1)">S</span>
  <span class="ds-avatar ds-avatar--40" style="--ds-avatar-color:var(--ds-label-4)">M</span>
  <span class="ds-avatar ds-avatar--40" style="--ds-avatar-color:var(--ds-label-6)"><svg class="ds-icon ds-icon--20" aria-hidden="true"><use href="#ds-icon-person"/></svg></span>
  <span class="ds-avatar-ring"><span class="ds-avatar" style="--ds-avatar-color:var(--ds-label-2)">L</span></span>
</div>
```

## React Native

```tsx
<Avatar name="Lan" size={46} image={photoUri} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- The 96 profile size.

Reference: IOMoney src/shared/ui/avatar.tsx, src/shared/ui/ledger.tsx (CounterpartyIcon initials).
