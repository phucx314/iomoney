# FAB (main action)

**Group:** Actions · [All components](README.md)

The 64px round accent button at the end of the tab bar. Creates the app's main object or opens the Action menu.

## When to use

- The one creation action that is needed from every main tab.

## When not to use

- Screens without a tab bar: put a primary Button in the content or footer.
- More than one FAB on a screen.

## Anatomy

- Container: 64 circle, `accent`, `shadow.floating`
- Icon: plus 28, stroke 2.4, `onAccent`

## Variants

| Variant | Description |
|---|---|
| default | Plus icon. |
| menu | Toggles the Action menu; the plus turns 45° into an X while open (`aria-expanded`). |

## Sizes

| Size | Spec |
|---|---|
| default | 64 (same as the tab bar height) |

## States

| State | Look and behaviour |
|---|---|
| default | Accent circle with plus. |
| pressed | Opacity 0.82. |
| focus | Web: accent ring. |
| disabled | Opacity 0.45. |
| loading | Not applicable. |
| error | Not applicable. |
| selected | Open menu: icon rotated 45° (X). |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `label` | `string` | — | Accessible name, e.g. "Open add menu" |
| `icon` | `IconName` | 'add' |  |
| `expanded` | `boolean` | false | When it controls a menu |
| `onPress` | `() => void` | — |  |

## Tokens

`size.tabBase`, `accent`, `onAccent`, `shadow.floating`, `radius.round`

## Accessibility

- Name changes with state: "Open add menu" / "Close add menu"; set `aria-expanded`.

## Do and don't

- **Do:** Sit it 12 to the right of the tab bar pill, same baseline.
- **Don't:** Use it for navigation.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div style="display:flex;gap:16px;align-items:center">
  <button class="ds-fab" aria-label="Open add menu" aria-expanded="false"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-add"/></svg></button>
  <button class="ds-fab" aria-label="Close add menu" aria-expanded="true"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-add"/></svg></button>
</div>
```

## React Native

```tsx
<Fab icon="add" label={open ? "Close add menu" : "Open add menu"} expanded={open} onPress={toggle} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- The 45° rotation as a CSS transition (the app animates the plus into an X its own way).

Reference: IOMoney src/shared/ui/navigation.tsx (tab bar add button).
