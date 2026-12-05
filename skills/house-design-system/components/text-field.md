# Text field

**Group:** Inputs · [All components](README.md)

A label, a 48px soft input box and an optional hint or error. Single or multi-line.

## When to use

- Free text: titles, names, notes.

## When not to use

- Choosing from a list: use Select.
- Numbers that matter: use Number field.

## Anatomy

- Label: 12/16 bold `subtle`, `space.label` (6) above the box
- Box: min height 48, radius `lg`, 1px `border`, `surfaceSoft`
- Text: 15 medium, padding 0 x `space.inset` (14); placeholder `placeholder`
- Hint: 12/17 `muted`, 4 below; error replaces it in `dangerText`

## Variants

| Variant | Description |
|---|---|
| single line | Default. |
| multiline | Min height 112, top padding 12, text starts at the top. |

## Sizes

| Size | Spec |
|---|---|
| default | 48 min height (grows with large text) |

## States

| State | Look and behaviour |
|---|---|
| default | `surfaceSoft` box, `border` line. |
| pressed | Not applicable. |
| focus | Border `accent`, background mixed 6% accent (12% dark), 3px ring outside at 24% (42% dark), label turns `accent`. |
| disabled | Opacity 0.45. |
| loading | Not applicable. |
| error | Same as focus in `danger`; label and message in `dangerText`. Error wins over focus. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `label` | `string` | — | Always visible above the box |
| `value` | `string` | — |  |
| `onChange` | `(text: string) => void` | — |  |
| `placeholder` | `string` | — | An example, never the label |
| `hint` | `string` | — |  |
| `error` | `string` | — | Replaces the hint |
| `multiline` | `boolean` | false |  |
| `keyboard` | `'default' \| 'numeric' \| 'email' \| 'phone'` | 'default' |  |
| `secure` | `boolean` | false | Password entry |

## Tokens

`surfaceSoft`, `border`, `text`, `subtle`, `muted`, `placeholder`, `accent`, `danger`, `dangerText`, `radius.lg`, `size.control`, `space.label`, `space.inset`, `space.xs`, `focus ring`

## Accessibility

- `<label for>` tied to the input; hint and error via `aria-describedby`; set `aria-invalid` on error.
- Height 48 meets the touch target.

## Do and don't

- **Do:** Keep 12 between one field's box (or hint) and the next label.
- **Do:** Use placeholders as examples ("What needs doing?").
- **Don't:** Hide the label inside the box.
- **Don't:** Put the label right under the field above it.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-card">
  <div class="ds-field">
    <label class="ds-field__label" for="f-title">Title</label>
    <input class="ds-input" id="f-title" placeholder="What needs doing?">
    <div class="ds-field__hint">Keep it short; add details below.</div>
  </div>
  <div class="ds-field">
    <label class="ds-field__label" for="f-notes">Notes</label>
    <textarea class="ds-textarea" id="f-notes" placeholder="Anything else to remember"></textarea>
  </div>
</div>
```

## React Native

```tsx
<TextField label="Title" value={title} onChange={setTitle}
  placeholder="What needs doing?" hint="Keep it short; add details below." error={titleError} />
```

Reference: IOMoney src/shared/ui/inputs.tsx (Field, useFieldFocus, FocusFrame), src/shared/ui/common.ts (field, fieldLabel, hint).
