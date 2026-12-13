# Icon button

**Group:** Actions · [All components](README.md)

A 42px round button holding one icon. For compact, well-known actions in headers, sheets and toolbars.

## When to use

- Header actions (notifications, settings, close, back).
- Toolbar actions where the icon is universally understood.

## When not to use

- Actions whose meaning is not obvious from the icon: use a Button with a label.
- The main action of a screen: use Button or FAB.

## Anatomy

- Container: 42 x 42 circle
- Icon: 20, `text` color (or a given tint)
- Hit area: extends 6 beyond the circle (54 total)

## Variants

| Variant | Description |
|---|---|
| soft | `surfaceSoft` fill (default). |
| bordered | Frosted fill (`frosted` + blur) with 1px `floatingBorder`. Used on headers over decoration. |
| plain | Transparent; inside toasts, chips and dense rows. |

## Sizes

| Size | Spec |
|---|---|
| default | 42, icon 20 |
| small | 28, icon 16 (an inline helper on a colored surface, such as the "?" beside the feature card's figure). Beside a field label or a section title, use the Help button (22) |

## States

| State | Look and behaviour |
|---|---|
| default | As the variant. |
| pressed | Opacity 0.7. |
| focus | Web: 3px accent ring. |
| disabled | Opacity 0.45. |
| loading | Not applicable (swap the icon for a 16 spinner if an action runs in place). |
| error | Not applicable. |
| selected | Toggle buttons: `accentSoft` fill, `accent` icon, `aria-pressed="true"`. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `icon` | `IconName` | — |  |
| `label` | `string` | — | Required accessible name (not shown) |
| `variant` | `'soft' \| 'bordered' \| 'plain'` | 'soft' |  |
| `size` | `'default' \| 'small'` | 'default' |  |
| `color` | `string` | colors.text | Icon color |
| `selected` | `boolean` | — | Makes it a toggle |
| `onPress` | `() => void` | — |  |

## Tokens

`size.iconButton`, `surfaceSoft`, `frosted`, `floatingBorder`, `text`, `accentSoft`, `accent`, `radius.round`

## Accessibility

- Always pass a label (`aria-label`); it is the only name.
- Visible 42 + 6 hit slop on each side = 54 touch target.

## Do and don't

- **Do:** Use the bordered variant on headers that sit over decoration.
- **Don't:** Put text inside; use a Pill button instead.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div style="display:flex;gap:8px;align-items:center">
  <button class="ds-icon-btn" aria-label="Edit"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-edit"/></svg></button>
  <button class="ds-icon-btn ds-icon-btn--bordered" aria-label="Settings"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-settings"/></svg></button>
  <button class="ds-icon-btn ds-icon-btn--plain" aria-label="More"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-more-vertical"/></svg></button>
  <button class="ds-icon-btn ds-icon-btn--sm" aria-label="Help"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-help"/></svg></button>
</div>
```

## React Native

```tsx
<IconButton icon="settings" label="Settings" variant="bordered" onPress={openSettings} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Plain and small variants (the app draws its 28px helpers inline, not as this component; the 22px label-line buttons are the Help button).
- Selected (toggle) look.

Reference: IOMoney src/shared/ui/buttons.tsx (IconButton).
