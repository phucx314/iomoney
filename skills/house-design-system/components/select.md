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
- Recent group (long lists): label "Recent" (caption 11 bold UPPERCASE `muted`, 12 above, 4 below, indented 16 like the options), up to 5 options used last, then the label "All" and the full list
- Search (optional): a Search field under the dropdown header, padding 0 16 8, empty and not focused each time the dropdown opens (no keyboard until the user taps it). It matches the label and the option's own value, ignoring case, accent marks and extra spaces ("sao paulo" finds "São Paulo"); every typed word must match, in any order; words of 3 letters or more match anywhere, shorter ones only at the start of a word. Pinned options stay whatever is typed. While searching the list is one flat list (no Recent group). No match: "Nothing matches “xyz”." in 14 medium `muted`, padding 16, at the top of the list when only pinned options are left, or as the empty text. The dropdown stays above the keyboard
- Leading item: one box width for every option (a logo plate, an icon tile, the add icon), so the labels line up
- Add new (optional): the last option, "Add …" with an `add` icon tile in the same box, pinned; it opens the item's own sheet over the form and picks the new item once saved

## Variants

| Variant | Description |
|---|---|
| plain | Value only. |
| with leading | Icon tile or avatar in front of the value. |
| with recent | 7 or more options and some history: a Recent group above All. Latest used first, only options the list offers, at most 5; they stay in All too. |
| searchable | Any list the user fills themselves (their own groups, labels) and long lists of known names (providers, icons): a search box, plus pinned options such as "Other" (type a name yourself). No length threshold: the same picker always searches. |
| search and create | A picker of the user's own things in a sheet: the search box first (8 below it, "Search labels"); "Add …" and Recent hide while searching; with no match, a hint "Nothing matches “xyz”." (8 above and below) then a "Create a new label" action that opens the create form with the typed name filled in. |
| with add new | Pickers of the user's own things: "Add …" at the end, so nobody leaves a form to create one. |
| many | Several choices (MultiSelectButton): the button shows a short summary of the chosen ones ("Home, Work") or "None"; options get a check box; with nothing to choose, a hint says what to create first. |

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
| `leading` | `(value: T, size) => ReactNode` | — | One box width for all options |
| `placeholder` | `string` | — | Shown when nothing is chosen |
| `emptyText` | `string` | 'No options.' |  |
| `searchable` | `boolean` | false | A search box over the labels |
| `pinned` | `T[]` | — | Options kept while searching ("Other", "Add …") |

## Tokens

`surfaceSoft`, `border`, `muted`, `overlay`, `surface`, `selection`, `accent`, `divider`, `radius.lg`, `radius.xl`, `size.sheetHeader`, `shadow.floating`

## Accessibility

- Button: `aria-haspopup="listbox"`, `aria-expanded`; dropdown: role `listbox`, options `option` with `aria-selected`.
- Return focus to the button on close.

## Do and don't

- **Do:** Keep the dropdown title the same as the field label.
- **Do:** Show Recent only when the list is long (7+) and there is history; order it by when an option was last used, not by the item's date.
- **Do:** Search without accent marks or case, so people can type the way they type.
- **Do:** Pick the item the user just created through "Add …".
- **Don't:** Use a native select styled differently from the field.
- **Don't:** Give recent options their own look: same option rows, only the group label tells them apart.
- **Don't:** Filter away the way out: "Other" and "Add …" stay while searching.
- **Don't:** Send people out of a form to create the thing they want to pick.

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
<div class="ds-dropdown" role="listbox" aria-label="Label">
  <div class="ds-dropdown__header"><h3 class="ds-dropdown__title">Label</h3><button class="ds-icon-btn ds-icon-btn--plain" aria-label="Close"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-close"/></svg></button></div>
  <ul class="ds-dropdown__list">
    <li class="ds-dropdown__group" role="presentation">Recent</li>
    <li><button class="ds-option" role="option" aria-selected="true"><span class="ds-icon-tile ds-icon-tile--28" style="--ds-tile-color:var(--ds-label-3)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-book"/></svg></span><span class="ds-option__label">Reading</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg></button></li>
    <li><button class="ds-option" role="option" aria-selected="false"><span class="ds-icon-tile ds-icon-tile--28" style="--ds-tile-color:var(--ds-label-1)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-sprout"/></svg></span><span class="ds-option__label">Garden</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg></button></li>
    <li class="ds-dropdown__group" role="presentation">All</li>
    <li><button class="ds-option" role="option" aria-selected="false"><span class="ds-icon-tile ds-icon-tile--28" style="--ds-tile-color:var(--ds-label-2)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-basket"/></svg></span><span class="ds-option__label">Errands</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg></button></li>
    <li><button class="ds-option" role="option" aria-selected="false"><span class="ds-icon-tile ds-icon-tile--28" style="--ds-tile-color:var(--ds-label-1)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-sprout"/></svg></span><span class="ds-option__label">Garden</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg></button></li>
    <li><button class="ds-option" role="option" aria-selected="true"><span class="ds-icon-tile ds-icon-tile--28" style="--ds-tile-color:var(--ds-label-3)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-book"/></svg></span><span class="ds-option__label">Reading</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg></button></li>
  </ul>
</div>
<div class="ds-dropdown" role="listbox" aria-label="Library">
  <div class="ds-dropdown__header"><h3 class="ds-dropdown__title">Library</h3><button class="ds-icon-btn ds-icon-btn--plain" aria-label="Close"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-close"/></svg></button></div>
  <div class="ds-dropdown__search"><label class="ds-search"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-search"/></svg><input class="ds-search__input" value="north" aria-label="Search"></label></div>
  <ul class="ds-dropdown__list">
    <li><button class="ds-option" role="option" aria-selected="false"><span class="ds-icon-tile ds-icon-tile--28 ds-icon-tile--round" style="--ds-tile-color:var(--ds-accent)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-book"/></svg></span><span class="ds-option__label">North Street Library</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg></button></li>
    <li><button class="ds-option" role="option" aria-selected="false"><span class="ds-icon-tile ds-icon-tile--28 ds-icon-tile--round" style="--ds-tile-color:var(--ds-accent)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-book"/></svg></span><span class="ds-option__label">Northgate Reading Room</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg></button></li>
    <li><button class="ds-option" role="option" aria-selected="false"><span class="ds-icon-tile ds-icon-tile--28 ds-icon-tile--round" style="--ds-tile-color:var(--ds-accent)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-add"/></svg></span><span class="ds-option__label">Add library</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg></button></li>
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
- Clearing the search with the field's clear button (the app's search box has one; the dropdown keeps it).
- "Search and create" names: the app's category sheet says "Search categories" / "Create a new category".

Reference: IOMoney src/shared/ui/inputs.tsx (SelectButton: searchable, pinned, plainSearch; MultiSelectButton), src/domain/recentCategories.ts + src/features/**/EditorModal.tsx (Recent group), src/features/**/accountLook.tsx (ADD_ACCOUNT, AccountMark, requestAddAccount).
