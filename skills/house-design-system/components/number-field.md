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
- Trailing tool (optional): 42 square, radius `md`, `accentSoft`, icon 20 `accent`; 6 from the right edge, the same as from the top and bottom ((56 − 2 − 42) ÷ 2)
- Grouping while typing: thousands marks in the user's language (1,000 / 1.000) appear as digits are typed (1 → 10 → 100 → 1,000), and the caret stays after the same digit. The grouping key does nothing; Backspace on a mark deletes the digit before it; a paste is read whole, in either mark style; a leading minus stays

## Variants

| Variant | Description |
|---|---|
| plain | Input only. |
| signed | Leading +/- toggle: `positiveSoft`/`positive` or `negativeSoft`/`negative`, icon 20 stroke 2.6. |
| with tool | Trailing button opens a Keypad or a picker. |
| with decimals | Values that often have decimals (measurements, rates): the decimal mark starts the decimals (once); on a keyboard with only the grouping key, that key typed at the end starts them too. |
| in a plain field | A secondary number (a limit, a starting count) can be a 48 Text field with `grouped`: same grouping, no toggle or tool. |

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
| `value` | `string` | — | Grouped in the user's language while typing |
| `onChange` | `(text) => void` | — |  |
| `decimals` | `boolean` | false | Values that often have decimals |
| `labelAction` | `ReactNode` | — | As Text field |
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

- **Do:** Group digits while typing, in the user's language, and keep the caret after the same digit.
- **Do:** Read a pasted number in either mark style ("1.000,5" and "1,000.5").
- **Don't:** Rely on color alone for the sign: the toggle shows + or -.
- **Don't:** Move the caret to the end after each digit, or make the grouping key insert a mark.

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

Reference: IOMoney src/shared/ui/inputs.tsx (AmountField, useMoneyTyping, AMOUNT_ROW_HEIGHT_EXTRA, CALCULATOR_BUTTON), src/shared/moneyInput.ts (typeMoneyInput, parseMoneyInput, formatMoneyInput), src/shared/ui/calculator.tsx (trigger).
