# Select

**Group:** Inputs · [All components](README.md)

A field-shaped button showing the current choice; tapping it opens a centered dropdown sheet of options.

## When to use

- One choice from 5+ options, or options with long labels or icons.

## When not to use

- 2-4 short options: use Segmented control.
- Several choices at once: use Chips.

## Anatomy

- Label above (`space.label`, 6)
- Button: field box, padding 0 x `space.inset` (14), optional leading item (icon tile 28), value 15 semiBold, chevron-down 18 `muted`
- Dropdown: scrim `overlay`, card radius `xl`, max 72% height, `shadow.floating`
- Dropdown header: 58, title 17 extra-bold, close icon button, hairline divider
- Option: min height 50, padding 0 x 16, label 15 medium; selected = `selection` background, `accent` bold label, check 20

## Variants

| Variant | Description |
|---|---|
| plain | Value only. |
| with leading | Icon tile or avatar in front of the value. |

## Sizes

| Size | Spec |
|---|---|
| default | 48 button, 50 options |

## States

| State | Look and behaviour |
|---|---|
| default | Field box with value. |
| pressed | Box darkens slightly (4% text mix). |
| focus | As Text field while the dropdown is open. |
| disabled | Opacity 0.45. |
| loading | Chevron replaced by a 16 spinner while options load. |
| error | As Text field. |
| selected | Option row: `selection` background, `accent` bold, check icon. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `label` | `string` | — |  |
| `options` | `T[]` | — |  |
| `value` | `T` | — |  |
| `onChange` | `(value: T) => void` | — |  |
| `getLabel` | `(value: T) => string` | String |  |
| `leading` | `(value: T) => ReactNode` | — |  |
| `placeholder` | `string` | — | Shown when nothing is chosen |
| `emptyText` | `string` | 'No options.' |  |

## Tokens

`surfaceSoft`, `border`, `muted`, `overlay`, `surface`, `selection`, `accent`, `divider`, `radius.lg`, `radius.xl`, `size.sheetHeader`, `shadow.floating`

## Accessibility

- Button: `aria-haspopup="listbox"`, `aria-expanded`; dropdown: role `listbox`, options `option` with `aria-selected`.
- Return focus to the button on close.

## Do and don't

- **Do:** Keep the dropdown title the same as the field label.
- **Don't:** Use a native select styled differently from the field.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-field">
  <span class="ds-field__label" id="l-list">List</span>
  <button class="ds-select" aria-haspopup="listbox" aria-labelledby="l-list">
    <span class="ds-icon-tile ds-icon-tile--28" style="--ds-tile-color:var(--ds-label-1)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-home"/></svg></span>
    <span class="ds-select__value">Home</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-chevron-down"/></svg>
  </button>
</div>
<div class="ds-dropdown" role="listbox" aria-label="List">
  <div class="ds-dropdown__header"><h3 class="ds-dropdown__title">List</h3><button class="ds-icon-btn ds-icon-btn--plain" aria-label="Close"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-close"/></svg></button></div>
  <ul class="ds-dropdown__list">
    <li><button class="ds-option" role="option" aria-selected="true"><span class="ds-option__label">Home</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg></button></li>
    <li><button class="ds-option" role="option" aria-selected="false"><span class="ds-option__label">Work</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg></button></li>
    <li><button class="ds-option" role="option" aria-selected="false"><span class="ds-option__label">Errands</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg></button></li>
  </ul>
</div>
```

## React Native

```tsx
<Select label="List" options={lists} value={list} onChange={setList}
  getLabel={(l) => l.name} leading={(l) => <IconTile icon={l.icon} color={l.color} size={28} />} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Loading state; placeholder style for an empty choice.

Reference: IOMoney src/shared/ui/inputs.tsx (SelectButton, dropdown sheet, option rows).
