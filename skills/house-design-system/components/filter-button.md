# Filter button

**Group:** Inputs · [All components](README.md)

A 54px card-like button that shows a filter's name and current value, with an optional square Reset button beside it.

## When to use

- Showing and changing the active filter above a list (period, list, status).

## When not to use

- Plain form choices: use Select.

## Anatomy

- Button: min height 54, radius `lg`, 1px `border`, `surface`, `shadow.card`, padding 0 x 16, gap 12
- Icon: 32 circle `accentSoft`, filter icon 16 `accent`
- Text: UPPERCASE caption label 11 `muted` over value 14 bold
- Chevron-down 18 `muted`
- Reset (only when a filter is set): 54 square, radius `lg`, `accentSoft`, icon 20, 8 to the right

## Variants

| Variant | Description |
|---|---|
| default |  |
| with reset | Reset button visible. |

## Sizes

| Size | Spec |
|---|---|
| default | 54 |

## States

| State | Look and behaviour |
|---|---|
| default | As described. |
| pressed | Opacity 0.82. |
| focus | Web: accent ring. |
| disabled | Opacity 0.45. |
| loading | Not applicable. |
| error | Not applicable. |
| selected | A non-default filter shows Reset. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `label` | `string` | — | UPPERCASE caption |
| `value` | `string` | — |  |
| `onPress` | `() => void` | — | Opens the filter sheet |
| `onReset` | `() => void` | — | Shows the reset button |

## Tokens

`surface`, `border`, `accentSoft`, `accent`, `muted`, `radius.lg`, `shadow.card`

## Accessibility

- Name combines label and value ("Period: This week"); reset named "Reset period".

## Do and don't

- **Do:** Show the full current value; truncate with an ellipsis.
- **Don't:** Hide the active filter inside a menu.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-filter">
  <button class="ds-filter-btn"><span class="ds-filter-btn__icon"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-filter"/></svg></span>
    <span class="ds-filter-btn__text"><span class="ds-filter-btn__label">Period</span><span class="ds-filter-btn__value">This week</span></span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-chevron-down"/></svg></button>
  <button class="ds-filter__reset" aria-label="Reset period"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-filter-reset"/></svg></button>
</div>
```

## React Native

```tsx
<FilterButton label="Period" value="This week" onPress={openFilter} onReset={resetFilter} />
```

Reference: IOMoney src/shared/ui/inputs.tsx (FilterButton).
