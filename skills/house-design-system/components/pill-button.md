# Pill button

**Group:** Actions · [All components](README.md)

A small rounded action, usually beside a section title ("+ Add", "All").

## When to use

- Secondary actions attached to a section or card header.
- Shortcuts that open a full list.

## When not to use

- Form submission: use Button.
- Filtering or selecting: use Chip.

## Anatomy

- Container: min height 32, padding 4 x 12, `accentSoft`
- Icon (optional): 15
- Label: 12/16 bold `accent`, up to 2 lines

## Variants

| Variant | Description |
|---|---|
| accent | Default tint. |
| tinted | Any status color as the tint (text and icon), same soft background. |

## Sizes

| Size | Spec |
|---|---|
| default | 32 min height; vertical padding only shows when the label wraps |

## States

| State | Look and behaviour |
|---|---|
| default | `accentSoft` with `accent` content. |
| pressed | Opacity 0.75. |
| focus | Web: accent ring. |
| disabled | Opacity 0.45. |
| loading | Not applicable. |
| error | Not applicable. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `label` | `string` | — |  |
| `icon` | `IconName` | — |  |
| `color` | `string` | colors.accent | Tint for text and icon |
| `onPress` | `() => void` | — |  |
| `accessibilityLabel` | `string` | label | When the visible word is too short alone ("Remind" read as "Remind Mai Khanh") |

## Tokens

`accentSoft`, `accent`, `radius.round`, `space.md`, `space.xs`, `text.label`

## Accessibility

- Role `button`. Hit area extends 6 beyond the pill (44 total).

## Do and don't

- **Do:** Keep the label to one or two words.
- **Don't:** Use more than one pill button per section header.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div style="display:flex;gap:8px">
  <button class="ds-pill-btn"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-add"/></svg>Add</button>
  <button class="ds-pill-btn"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-list"/></svg>All</button>
  <button class="ds-pill-btn"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-chevron-right"/></svg>Open</button>
</div>
```

## React Native

```tsx
<PillButton icon="add" label="Add" onPress={addItem} />
```

Reference: IOMoney src/shared/ui/buttons.tsx (PillButton).
