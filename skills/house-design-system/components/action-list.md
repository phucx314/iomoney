# Action list

**Group:** Actions · [All components](README.md)

Soft rows of actions inside a bottom sheet: a round tinted icon and a bold label, 56 high, 8 apart. The destructive one is red and stands apart at the end.

## When to use

- The actions on one item, in its detail or options sheet (Edit, Share, Pause, Delete).
- Actions on a selection (Move, Mark, Delete).

## When not to use

- Creating new things from the FAB: use Action menu.
- Choosing a value: use Select or Chip.
- Going to another page: use List row (nav).

## Anatomy

- List: a column, gap `space.sm` 8, a group of its own after the sheet's other content
- Row: min height 56, radius `lg`, padding 0 × `space.md` 12, gap 12, `surfaceSoft`
- Icon: 36 circle, the tone (default `accent`) mixed over the row's own fill (12% light, 20% dark), icon 19 in the tone
- Label: 14/20 bold `text`, up to 2 lines
- Trailing (optional): chevron 18 `muted` when the action opens something else; check 20 `accent` on the active option
- Destructive: `dangerSoft` row, icon `danger` tinted over `dangerSoft` (a deeper red, not brown), label `dangerText`; last, 8 further apart

## Variants

| Variant | Description |
|---|---|
| default | Soft row, accent icon. |
| toned | Icon in another tone (`warning` for "Mark important", `muted` for taking it back). |
| destructive | Delete, Remove: the red row, last and apart. |
| active | The current choice among the actions: `selection` row and fill under the icon, check. |
| leading | A logo or avatar in place of the icon (choosing an app). |

## Sizes

| Size | Spec |
|---|---|
| default | 56 min, full width |

## States

| State | Look and behaviour |
|---|---|
| default | As the variant. |
| pressed | `opacity.pressed` 0.82. |
| focus | Web: accent ring. |
| disabled | Opacity 0.45, not tappable (an action that needs a selection). |
| loading | Not applicable: the sheet closes and the action runs. |
| error | Not applicable. |
| selected | Active: `selection` row, check 20 `accent`. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `icon` | `IconName` | — |  |
| `text` | `string` | — |  |
| `iconColor` | `string` | accent (danger when destructive) |  |
| `trailing` | `boolean` | false | Chevron |
| `destructive` | `boolean` | false |  |
| `active` | `boolean` | false |  |
| `disabled` | `boolean` | false |  |
| `leading` | `ReactNode` | — | Replaces the icon |
| `onPress` | `() => void` | — | Usually closes the sheet first |

## Tokens

`surfaceSoft`, `accent`, `danger`, `dangerSoft`, `dangerText`, `selection`, `muted`, `text`, `radius.lg`, `radius.round`, `space.sm`, `space.md`, `tint 12/20%`

## Accessibility

- Each row is a button named by its label; the active one is marked selected.
- Destructive actions confirm with a Dialog or offer Undo.

## Do and don't

- **Do:** Tint the icon circle over the row's own fill.
- **Do:** Put the destructive action last, a little apart.
- **Do:** Close the sheet before the action runs.
- **Don't:** Put an accent icon on a red row.
- **Don't:** Have more than one destructive row.
- **Don't:** Mix action rows and list rows in one sheet.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-sheet" style="animation:none">
  <div class="ds-sheet__header"><h2 class="ds-sheet__title">Book club</h2><div class="ds-sheet__actions"><button class="ds-icon-btn" aria-label="Close"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-close"/></svg></button></div></div>
  <div class="ds-sheet__body">
    <div class="ds-action-list">
      <button class="ds-action"><span class="ds-action__icon"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-edit"/></svg></span><span class="ds-action__text">Edit</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-chevron-right"/></svg></button>
      <button class="ds-action"><span class="ds-action__icon"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-share"/></svg></span><span class="ds-action__text">Share with others</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-chevron-right"/></svg></button>
      <button class="ds-action" style="--ds-action-tone:var(--ds-warning)"><span class="ds-action__icon"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-pause"/></svg></span><span class="ds-action__text">Pause for now</span></button>
      <button class="ds-action ds-action--danger ds-action-list__apart"><span class="ds-action__icon"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-trash"/></svg></span><span class="ds-action__text">Delete</span></button>
    </div>
  </div>
</div>
```

## React Native

```tsx
<ActionList>
  <ActionOption icon="edit" text="Edit" trailing onPress={edit} />
  <ActionOption icon="pause" text="Pause for now" iconColor={colors.warning} onPress={pause} />
  <ActionOption icon="trash" text="Delete" destructive onPress={remove} />
</ActionList>
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Pressed look, button role and focus ring (the app's ActionOption has no pressed style and no role).

Reference: IOMoney src/features/**/BulkActionsToolbar.tsx (ActionOption, useSelectionStyles option / optionDanger / optionIcon), used by the item, account, contact, backup and selection sheets.
