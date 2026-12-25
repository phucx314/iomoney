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
- Label action (optional): a Help button or another 22 label-line button at the end of the label line, gap 8; the line stays as tall as the label (16) and the label gives way first. Or a text link there for managing what the field picks from: edit icon 14 + "Manage" 13 bold `accent`, gap 4, min 24, padding 0 8, hit slop 12; the line becomes 24 tall
- Formatting while typing (optional): the box rewrites what is typed into a fixed shape and keeps the caret after the same character

## Variants

| Variant | Description |
|---|---|
| single line | Default. |
| multiline | Min height 112, top padding 12, text starts at the top. |
| formatted | A short, fixed format filled in while typing. Month/year MM/YY: 1 → 1, 12 → 12/, 1226 → 12/26; 4 → 04/ (2–9 can only be a month), 13 → 01/3, 00 drops the second 0; Backspace after the slash takes the digit before it too; a paste ("12/26", "1226", "12-2026") becomes 12/26, and text that is no date stays as pasted, for the save to explain. Amounts: see Number field. |
| link / email | `url` or `email` keyboard: no capital first letter, no autocorrect. |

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
| `keyboard` | `'default' \| 'numeric' \| 'decimal' \| 'email' \| 'phone' \| 'url'` | 'default' | Links and emails: no auto-capital, no autocorrect |
| `secure` | `boolean` | false | Password entry |
| `labelAction` | `ReactNode` | — | A 22 button at the end of the label line (Help button, copy), or a Manage text link |
| `inputRef` | `Ref` | — | Lets the form focus this field to show its error (the screen scrolls to it) |
| `format` | `(before, after) => { text, caret }` | — | Rewrites the text while typing (MM/YY) |
| `grouped` | `boolean` | false | Groups thousands while typing, as Number field |

## Tokens

`surfaceSoft`, `border`, `text`, `subtle`, `muted`, `placeholder`, `accent`, `danger`, `dangerText`, `radius.lg`, `size.control`, `space.label`, `space.inset`, `space.xs`, `focus ring`

## Accessibility

- `<label for>` tied to the input; hint and error via `aria-describedby`; set `aria-invalid` on error.
- Height 48 meets the touch target.

## Do and don't

- **Do:** Keep 12 between one field's box (or hint) and the next label.
- **Do:** Use placeholders as examples ("What needs doing?"; "MM/YY" for a formatted field).
- **Do:** Format while typing only where the shape is fixed (dates such as MM/YY, amounts), and keep the caret where the user is.
- **Don't:** Hide the label inside the box.
- **Don't:** Put the label right under the field above it.
- **Don't:** Let a label-line button make the label line taller or touch the box under it.
- **Don't:** Guess when a paste does not fit the format: leave it and say what is wrong on save.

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
  <div class="ds-field">
    <div class="ds-field__label-line"><label class="ds-field__label" for="f-exp">Valid until</label><button class="ds-help-btn" aria-label="Why month and year only?" aria-expanded="false"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-help"/></svg></button></div>
    <input class="ds-input" id="f-exp" inputmode="numeric" placeholder="MM/YY" value="12/2">
  </div>
</div>
```

## React Native

```tsx
<TextField label="Title" value={title} onChange={setTitle}
  placeholder="What needs doing?" hint="Keep it short; add details below." error={titleError} />
<TextField label="Valid until" value={expiry} onChange={setExpiry} keyboard="numeric" placeholder="MM/YY"
  format={typeExpiry} labelAction={<HelpButton open={help} onPress={toggleHelp} label="Why month and year only?" />} />
```

Reference: IOMoney src/shared/ui/inputs.tsx (Field, FieldLabel, useFormattedTyping, useFieldFocus, FocusFrame), src/shared/ui/common.ts (field, fieldLabel, hint, HINT_LINE), src/shared/expiryInput.ts (typeExpiryInput).
