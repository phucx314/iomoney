# Switch

**Group:** Inputs · [All components](README.md)

An on/off toggle for settings that take effect at once. Colors come from the system; the shape follows the platform.

## When to use

- Settings rows (Dark mode, Notifications).

## When not to use

- Form options saved with a Save button: use Checkbox.

## Anatomy

- Track: 44 x 26 round; off `controlStrong`, on `accent`
- Thumb: 20 circle with a small shadow; on `surfaceRaised`, off `muted` (a raised-surface thumb on the off track all but vanished in dark themes; `muted` stands out 4.4–7:1 against the surface)
- Placed at the end of a nav-style row, centered vertically; the row text explains the effect

## Variants

| Variant | Description |
|---|---|
| default |  |

## Sizes

| Size | Spec |
|---|---|
| default | 44 x 26 on the web; native platforms keep their own switch size |

## States

| State | Look and behaviour |
|---|---|
| default | Off: `controlStrong` track, `muted` thumb. |
| pressed | Track opacity 0.82. |
| focus | Web: accent ring. |
| disabled | Opacity 0.45. |
| loading | Not applicable (apply instantly; revert with a toast on failure). |
| error | Not applicable. |
| selected | On: `accent` track, thumb moved right. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `value` | `boolean` | — |  |
| `onChange` | `(value) => void` | — |  |
| `label` | `string` | — | Accessible name if no visible row text is linked |
| `disabled` | `boolean` | false |  |

## Tokens

`accent`, `controlStrong`, `surfaceRaised`

## Accessibility

- `role="switch"` with `aria-checked` (or a checkbox input with role switch); 44 min hit height.

## Do and don't

- **Do:** Describe the current effect under the label ("Glass effect on bars and dialogs").
- **Don't:** Put a switch in a form that also has Save.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-card ds-card--rows">
  <label class="ds-row ds-row--nav" style="padding-left:0;padding-right:0;background:transparent">
    <span class="ds-row__body"><span class="ds-row__title">Frosted blur</span><span class="ds-row__subtitle">Glass effect on bars and dialogs</span></span>
    <span class="ds-switch"><input class="ds-switch__input" type="checkbox" role="switch" checked><span class="ds-switch__track"></span></span>
  </label>
  <label class="ds-row ds-row--nav" style="padding-left:0;padding-right:0;background:transparent">
    <span class="ds-row__body"><span class="ds-row__title">Animations</span><span class="ds-row__subtitle">Off: everything stays still</span></span>
    <span class="ds-switch"><input class="ds-switch__input" type="checkbox" role="switch"><span class="ds-switch__track"></span></span>
  </label>
</div>
```

## React Native

```tsx
<Switch value={blur} onValueChange={setBlur}
  trackColor={{ false: theme.colors.controlStrong, true: theme.colors.accent }}
  thumbColor={theme.colors.surfaceRaised} ios_backgroundColor={theme.colors.controlStrong} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- The web switch size (44 x 26 track, 20 thumb) and thumb shadow; the app uses the platform switch.

Reference: IOMoney src/shared/ui/inputs.tsx (ToggleSwitch: the platform Switch in theme colors; Settings and the open-with-app check sheet).
