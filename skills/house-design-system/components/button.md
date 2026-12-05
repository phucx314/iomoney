# Button

**Group:** Actions · [All components](README.md)

A pill-shaped button: icon and label centered as one group. The main way to act on a screen, a form or a dialog.

## When to use

- The primary action of an area (Save, Continue, Book).
- Paired actions in a footer: Secondary + Primary side by side.
- Destructive confirmation (Danger).

## When not to use

- Small inline actions next to a title: use Pill button.
- Icon-only actions: use Icon button.
- More than one primary button in the same area.

## Anatomy

- Container: pill, min height 48, padding 0 x 16
- Icon (optional): 18, gap 8 before the label
- Label: 14/18 bold, centered, up to 2 lines

## Variants

| Variant | Description |
|---|---|
| primary | `accent` fill, `onAccent` text, `shadow.card`. One per area. |
| secondary | `surface` fill, 1px `borderStrong`, `text` label. Cancel, Back, neutral actions. |
| danger | `danger` fill, `onSignal` text. Delete, Remove. |
| ghost | `accentSoft` fill, `accent` text. Low-emphasis positive actions. |

## Sizes

| Size | Spec |
|---|---|
| default | min height 48, stretches to share the row (`flex: 1`) |
| compact | min height 38, padding 0 x 12, hugs its label, one line |
| inline | default height, hugs its label (`.ds-btn--inline`) |

## States

| State | Look and behaviour |
|---|---|
| default | As the variant. |
| pressed | Opacity 0.82. |
| focus | Web keyboard focus: 3px ring of `accent` at 24% (42% dark). |
| disabled | Opacity 0.45, not tappable. |
| loading | Spinner (16) replaces the icon; label stays; not tappable; `aria-busy`. |
| error | Not applicable (show errors next to the field or in a callout). |
| selected | Not applicable (use Chip or Segmented control for selection). |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `variant` | `'primary' \| 'secondary' \| 'danger' \| 'ghost'` | 'primary' | Visual emphasis |
| `label` | `string` | — | Visible text; also the accessible name |
| `icon` | `IconName` | — | Leading icon, dropped automatically when the label wraps |
| `size` | `'default' \| 'compact'` | 'default' | Compact = 38 high, one line |
| `disabled` | `boolean` | false |  |
| `loading` | `boolean` | false | Shows a spinner, blocks presses |
| `onPress` | `() => void` | — |  |

## Tokens

`accent`, `onAccent`, `surface`, `borderStrong`, `text`, `danger`, `onSignal`, `accentSoft`, `size.control`, `radius.round`, `space.lg`, `space.sm`, `shadow.card`, `text.body`

## Accessibility

- Role `button`; the label is the name. Icon is decorative (`aria-hidden`).
- Touch target ≥ 48 high (compact 38 + surrounding gap; give it 44 hit area if used alone).
- Loading: keep focus on the button and set `aria-busy="true"`.

## Do and don't

- **Do:** Pair Cancel (secondary) left and the action (primary) right, equal width, gap 12.
- **Do:** Let long labels wrap to two lines; the icon drops out.
- **Don't:** Shrink the font to fit.
- **Don't:** Use danger for anything that is not destructive.
- **Don't:** Put two primary buttons next to each other.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-btn-row">
  <button class="ds-btn ds-btn--secondary"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-close"/></svg><span class="ds-btn__label">Cancel</span></button>
  <button class="ds-btn ds-btn--primary"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-save"/></svg><span class="ds-btn__label">Save</span></button>
</div>
<div class="ds-btn-row">
  <button class="ds-btn ds-btn--ghost"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-share"/></svg><span class="ds-btn__label">Share</span></button>
  <button class="ds-btn ds-btn--danger"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-trash"/></svg><span class="ds-btn__label">Delete</span></button>
</div>
<button class="ds-btn ds-btn--secondary ds-btn--compact"><span class="ds-btn__label">Compact</span></button>
```

## React Native

```tsx
<View style={{ flexDirection: "row", gap: theme.space.md }}>
  <Button variant="secondary" icon="close" label="Cancel" onPress={onCancel} />
  <Button variant="primary" icon="save" label="Save" onPress={onSave} loading={saving} />
</View>
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Loading state and its spinner (the app only disables the button while busy).
- Keyboard focus ring (the app is touch-only).

Reference: IOMoney src/shared/ui/buttons.tsx (PrimaryButton, SecondaryButton, DangerButton, GhostButton).
