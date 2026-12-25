# Selection bar

**Group:** Actions · [All components](README.md)

In selection mode, a round tinted bar takes the search box's place: close, how many are selected, and the actions that apply to them, with Delete last.

## When to use

- Acting on several items of a list at once (delete, move, mark done).

## When not to use

- Lists of a handful of items: an action menu per row is enough.

## Anatomy

- Bar: in the search box's place, so the list does not move; min 52, round, `accentSoft`, padding 0 4, gap 8
- Close: 40 icon button, no fill, `close` 18 `accent`
- Count: "3 selected", 14 extra-bold `accent`, one line, takes the free width
- One item selected: the count gives way to its own actions (Duplicate, Edit: 42 icon buttons, `surface` fill, `accent` glyph)
- Delete: compact danger button, last: min 38, padding 0 12, round, `danger`, trash 18 + label 14/18 bold `onSignal` naming what goes ("Delete 3 tasks")
- Narrow bar (house rule; the reference app does not handle it, its bar is always 328 at 360): the bar never grows past its place. The count keeps its words and never shrinks; Delete's label gives way first with an ellipsis, and below 320 wide Delete shows its trash icon alone, a 40 round button that keeps its full name ("Delete 3 tasks") as its accessible label

## Variants

| Variant | Description |
|---|---|
| several selected | Close, count, Delete. |
| one selected | Close, the item's own actions, Delete. |

## Sizes

| Size | Spec |
|---|---|
| default | 52 min |
| narrow (< 320) | Delete as a 40 icon button |

## States

| State | Look and behaviour |
|---|---|
| default | Shown while at least one item is selected. |
| pressed | Buttons: their own pressed look. |
| focus | Web: accent ring on each button. |
| disabled | Not applicable: the bar leaves when nothing is selected. |
| loading | Not applicable. |
| error | Not applicable. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `count` | `number` | — |  |
| `onClose` | `() => void` | — | Ends selection |
| `actions` | `{ icon, label, onPress }[]` | — | Shown when exactly one is selected |
| `onDelete` | `() => void` | — |  |
| `noun` | `string` | — | For the Delete label and its confirm |

## Tokens

`accentSoft`, `accent`, `surface`, `danger`, `onSignal`, `radius.round`, `space.sm`

## Accessibility

- Close is named "End selection"; the count is plain text read after it.
- A long press starts selection; every row also says in its name whether it is selected.

## Do and don't

- **Do:** Enter selection with a long press on a row; then a tap toggles a row.
- **Do:** Ask before deleting, naming what goes ("Delete 3 tasks?") and where it goes ("Everything goes to Trash, where you can restore it."); the confirm button repeats the label.
- **Do:** Keep the header block (search, filters) shown while selecting.
- **Don't:** Add checkboxes to the rows: the selected row's own mark turns into a check (List row, selected).
- **Don't:** Let the count ellipsize ("3 sele…"): Delete gives way first.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-stack">
  <div class="ds-selection-bar"><div class="ds-selection-bar__inner"><button class="ds-icon-btn ds-icon-btn--plain" aria-label="End selection"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-close"/></svg></button><span class="ds-selection-bar__count">3 selected</span><button class="ds-btn ds-btn--danger ds-btn--compact" aria-label="Delete 3 tasks"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-trash"/></svg><span class="ds-btn__label" aria-hidden="true">Delete 3 tasks</span></button></div></div>
  <div class="ds-selection-bar"><div class="ds-selection-bar__inner"><button class="ds-icon-btn ds-icon-btn--plain" aria-label="End selection"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-close"/></svg></button><span class="ds-selection-bar__count" aria-hidden="true"></span><button class="ds-icon-btn ds-icon-btn--surface" aria-label="Duplicate"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-copy"/></svg></button><button class="ds-icon-btn ds-icon-btn--surface" aria-label="Edit"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-edit"/></svg></button><button class="ds-btn ds-btn--danger ds-btn--compact" aria-label="Delete 1 task"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-trash"/></svg><span class="ds-btn__label" aria-hidden="true">Delete 1 task</span></button></div></div>
</div>
```

## React Native

```tsx
<SelectionToolbar count={selected.size} onClose={endSelection}
  single={selected.size === 1 ? [{ icon: "copy", label: "Duplicate", onPress: duplicate }, { icon: "edit", label: "Edit", onPress: edit }] : undefined}
  onDelete={() => confirmDelete(selected)} deleteLabel={t("Delete {{count}} tasks", { count: selected.size })} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- The narrow bar rule (Delete shrinks, then icon only below 320). In the app the count can ellipsize and Delete never shrinks; at 360 it never needs to.

Reference: IOMoney src/features/**/BulkActionsToolbar.tsx (SelectionToolbar), src/features/**/DebtsScreen.tsx (selection mode), src/shared/ui/layout.tsx (SelectedMark), src/shared/ui/buttons.tsx (DangerButton compact).
