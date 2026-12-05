# Number field

**Group:** Inputs · [All components](README.md)

A 56px field for a key figure (quantity, duration, score), with an optional leading toggle (sign or unit) and a trailing tool button (e.g. open a Keypad).

## When to use

- Numbers the user will scan later and that may have a direction (+/-).

## When not to use

- IDs, phone numbers, codes: use Text field with a numeric keyboard.

## Anatomy

- Label + hint as in Text field
- Box: min height 56, radius `lg`, `surfaceSoft`, 1px `border`
- Leading segment (optional): 48 wide, 1px `border` divider, holding a 36 round toggle
- Input: 20, figures style, lining numerals, padding 0 x 12
- Trailing tool (optional): 42 square, radius `md`, `accentSoft`, icon 20 `accent`

## Variants

| Variant | Description |
|---|---|
| plain | Input only. |
| signed | Leading +/- toggle: `positiveSoft`/`positive` or `negativeSoft`/`negative`, icon 20 stroke 2.6. |
| with tool | Trailing button opens a Keypad or a picker. |

## Sizes

| Size | Spec |
|---|---|
| default | 56 (control + 8) |

## States

| State | Look and behaviour |
|---|---|
| default | As Text field. |
| pressed | Toggle and tool: opacity 0.82. |
| focus | As Text field; the leading divider turns accent at 40%. |
| disabled | Opacity 0.45; a locked sign toggle alone can be disabled. |
| loading | Not applicable. |
| error | As Text field. |
| selected | Toggle shows the current sign. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `label` | `string` | — |  |
| `value` | `string` | — | Formatted in the user's language on blur |
| `onChange` | `(text) => void` | — |  |
| `sign` | `'positive' \| 'negative'` | — | Shows the toggle |
| `onSignChange` | `(sign) => void` | — |  |
| `tool` | `{ icon, label, onPress }` | — | Trailing button |
| `hint / error` | `string` | — |  |

## Tokens

`surfaceSoft`, `border`, `positive`, `positiveSoft`, `negative`, `negativeSoft`, `accentSoft`, `accent`, `text.heading`, `font display`, `radius.lg`, `radius.md`

## Accessibility

- Toggle has a name describing the result ("Switch to negative").
- Use `inputmode="decimal"` on the web.

## Do and don't

- **Do:** Group digits on blur in the user's language.
- **Don't:** Rely on color alone for the sign: the toggle shows + or -.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-card">
  <div class="ds-field">
    <label class="ds-field__label" for="f-qty">Change</label>
    <div class="ds-number-field">
      <div class="ds-number-field__lead"><button class="ds-number-field__toggle ds-number-field__toggle--negative" aria-label="Switch to positive"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-minus"/></svg></button></div>
      <input class="ds-number-field__input" id="f-qty" inputmode="decimal" value="1,250">
      <button class="ds-number-field__tool" aria-label="Open keypad"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-calculator"/></svg></button>
    </div>
    <div class="ds-field__hint">Use the sign button to switch direction.</div>
  </div>
</div>
```

## React Native

```tsx
<NumberField label="Change" value={text} onChange={setText}
  sign={sign} onSignChange={setSign} tool={{ icon: "calculator", label: "Open keypad", onPress: openKeypad }} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Generic name and the unit-toggle use (the reference app only uses it for signed values).

Reference: IOMoney src/shared/ui/inputs.tsx (AmountField), src/shared/ui/calculator.tsx (trigger).
