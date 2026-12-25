# Search field

**Group:** Inputs · [All components](README.md)

A fully round 46px search bar on `surface` with a soft shadow, at the top of a list.

## When to use

- Filtering a long list by text.

## When not to use

- Inside forms: use Text field.

## Anatomy

- Container: min height 46, radius round, 1px `border`, `surface`, `shadow.card`, padding 0 x 16, gap 8
- Search icon 18 `muted` (accent while focused)
- Input 14 medium
- Clear button: close icon 16, appears when there is text

## Variants

| Variant | Description |
|---|---|
| default |  |
| in a picker | Under a dropdown's header (padding 0 16 8), first in a picker sheet (8 below it), or over a filter checklist (padding 8). Placeholder names what is searched ("Search labels"). Never focused on open. |

## Sizes

| Size | Spec |
|---|---|
| default | 46 |

## States

| State | Look and behaviour |
|---|---|
| default | Muted icon. |
| pressed | Not applicable. |
| focus | Accent border, ring and tint; icon turns accent. A list screen keeps its header block shown while the field is focused. |
| disabled | Opacity 0.45. |
| loading | Swap the search icon for a 16 spinner while results load. |
| error | Not applicable. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `value` | `string` | — |  |
| `onChange` | `(text) => void` | — |  |
| `placeholder` | `string` | 'Search' |  |
| `onClear` | `() => void` | — |  |
| `onFocusChange` | `(focused) => void` | — | Lets the screen keep its header block shown |

## Tokens

`surface`, `border`, `muted`, `accent`, `shadow.card`, `size.search`, `radius.round`

## Accessibility

- `type="search"` with a label (visually hidden is fine); clear button named "Clear search".

## Do and don't

- **Do:** Show results as the user types, after a short pause.
- **Don't:** Put a separate Search button next to it.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<label class="ds-search"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-search"/></svg>
  <span class="ds-sr-only">Search tasks</span>
  <input class="ds-search__input" type="search" placeholder="Search tasks" value="plants">
  <button class="ds-search__clear" aria-label="Clear search"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-close"/></svg></button>
</label>
```

## React Native

```tsx
<SearchField value={query} onChange={setQuery} placeholder="Search tasks" />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Loading spinner in place of the icon.

Reference: IOMoney src/shared/ui/inputs.tsx (SearchField).
