# Action menu

**Group:** Actions · [All components](README.md)

A compact frosted panel that grows out of the FAB's corner, one row per kind of thing to create.

## When to use

- The FAB can create several kinds of things (task, list, note).

## When not to use

- Long lists or settings: use a Bottom sheet.
- Contextual actions on one item: use a sheet or dialog.

## Anatomy

- Panel: radius `lg`, hairline `floatingBorder`, `floatingSurface` (frosted), `shadow.floating`, max width 340, anchored above the FAB on the right
- Row: min height 60, padding 10 x 14, gap 12
- Row icon: 36 circle `accentSoft`, icon 19 stroke 2.1 `accent`
- Title 15/20 extra-bold, subtitle 12/16 medium `muted`
- Separator: hairline `divider`, indented to the text

## Variants

| Variant | Description |
|---|---|
| default | Icon + title + subtitle rows. |

## Sizes

| Size | Spec |
|---|---|
| default | Hugs its rows, inside the page margins (16) |

## States

| State | Look and behaviour |
|---|---|
| default | Panel shown with scale 0.7 → 1 and a 140ms fade. |
| pressed | Row background `selection`. |
| focus | Web: accent ring on the row. |
| disabled | Row opacity 0.45. |
| loading | Not applicable. |
| error | Not applicable. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `items` | `{ icon, title, subtitle?, onPress }[]` | — |  |
| `open` | `boolean` | — |  |
| `onClose` | `() => void` | — | Tap outside or Back |

## Tokens

`floatingSurface`, `floatingBorder`, `accentSoft`, `accent`, `selection`, `divider`, `radius.lg`, `shadow.floating`

## Accessibility

- Role `menu`, rows `menuitem`; focus the first row on open; Escape closes and returns focus to the FAB.

## Do and don't

- **Do:** Write subtitles that say what the thing is for.
- **Don't:** Put more than about five rows in it.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-menu" role="menu">
  <button class="ds-menu__item" role="menuitem"><span class="ds-menu__icon"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check-circle"/></svg></span><span><span class="ds-menu__title">Task</span><span class="ds-menu__subtitle">Something to get done</span></span></button>
  <button class="ds-menu__item" role="menuitem"><span class="ds-menu__icon"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-list"/></svg></span><span><span class="ds-menu__title">List</span><span class="ds-menu__subtitle">Group related tasks</span></span></button>
  <button class="ds-menu__item" role="menuitem"><span class="ds-menu__icon"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-note"/></svg></span><span><span class="ds-menu__title">Note</span><span class="ds-menu__subtitle">Write it down for later</span></span></button>
</div>
```

## React Native

```tsx
<ActionMenu open={open} onClose={close} items={[
  { icon: "check-circle", title: "Task", subtitle: "Something to get done", onPress: newTask },
  { icon: "list", title: "List", subtitle: "Group related tasks", onPress: newList }
]} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Menu/menuitem roles and keyboard behaviour (the app is touch-only).

Reference: IOMoney src/shared/ui/addMenu.tsx.
