# Checkbox

**Group:** Inputs · [All components](README.md)

A 24px rounded square with a label row (min height 52), and a round selection mark for multi-select lists.

## When to use

- Independent on/off options in a form.
- Selecting several rows in a list (selection mark).

## When not to use

- Settings that apply immediately: use Switch.
- One choice from a few: use Segmented control.

## Anatomy

- Row: min height 52, gap 12
- Box: 24, radius 7, 2px `borderStrong`, `surface`
- Check: 16, stroke 2.6, `onAccent`
- Label 14 bold, optional hint 12/17 `muted`
- Selection mark: 22 circle, 2px `borderStrong`; selected = `accent` with a 13 check; leading a list row it is top-aligned with the title

## Variants

| Variant | Description |
|---|---|
| checkbox row | Box + label + hint. |
| selection mark | Round, leading a list row in selection mode. |

## Sizes

| Size | Spec |
|---|---|
| default | 24 box / 22 mark, 52 row |

## States

| State | Look and behaviour |
|---|---|
| default | Empty box. |
| pressed | Box opacity 0.82. |
| focus | Web: accent ring around the box. |
| disabled | Opacity 0.45. |
| loading | Not applicable. |
| error | Box border `danger` (e.g. a required agreement). |
| selected | `accent` fill and border, check in `onAccent`. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `checked` | `boolean` | — |  |
| `onChange` | `(checked) => void` | — |  |
| `label` | `string` | — |  |
| `hint` | `string` | — |  |
| `disabled` | `boolean` | false |  |

## Tokens

`accent`, `onAccent`, `borderStrong`, `surface`, `radius.xs`, `muted`, `danger`

## Accessibility

- Real checkbox input (visually hidden) inside the label, so the whole row toggles it.
- Row height 52 is the touch target.

## Do and don't

- **Do:** Word labels positively ("Repeat this task", not "Don't repeat").
- **Don't:** Use checkboxes for actions that run immediately.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<label class="ds-check"><input class="ds-check__input" type="checkbox" checked><span class="ds-check__box"></span>
  <span class="ds-check__text"><span class="ds-check__label">Repeat this task</span><span class="ds-check__hint">Every week on the same day.</span></span></label>
<label class="ds-check"><input class="ds-check__input" type="checkbox"><span class="ds-check__box"></span>
  <span class="ds-check__text"><span class="ds-check__label">Mark as important</span></span></label>
<label class="ds-check"><input class="ds-check__input" type="checkbox" checked><span class="ds-radio__mark"></span>
  <span class="ds-check__text"><span class="ds-check__label">Selection mark (multi-select lists)</span></span></label>
```

## React Native

```tsx
<CheckboxRow checked={repeat} onChange={setRepeat} label="Repeat this task" hint="Every week on the same day." />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Error look; keyboard focus ring.

Reference: IOMoney src/shared/ui/layout.tsx (Checkbox, CheckboxRow, SelectionMark).
