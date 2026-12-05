# Keypad

**Group:** Inputs · [All components](README.md)

A calculator-style number pad in a sheet: a display (expression and result) over a 4-column grid of keys.

## When to use

- Entering or computing a number without the system keyboard (quick sums, scores).

## When not to use

- Plain number entry: the Number field with the system keyboard is enough.

## Anatomy

- Display: min height 104, radius `lg`, `surfaceSunken`, 1px `border`, padding 16, right-aligned
- Expression 15 semiBold `muted`; result 32 figures style
- Grid: 4 columns, gap 8
- Key: min height 54, radius `lg`, `surfaceSoft`, 20 bold

## Variants

| Variant | Description |
|---|---|
| digit key | `surfaceSoft`, `text`. |
| operator | `accentSoft`, `accent`. |
| clear | `highlightSoft`, `highlight`. |
| primary (apply) | `accent`, `onAccent`. |

## Sizes

| Size | Spec |
|---|---|
| default | keys 54 high, 4 per row |

## States

| State | Look and behaviour |
|---|---|
| default | As the key variant. |
| pressed | Opacity 0.82. |
| focus | Web: accent ring. |
| disabled | Opacity 0.45 (e.g. Apply with an invalid result). |
| loading | Not applicable. |
| error | Result in `danger` when the expression is invalid. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `value` | `number` | — | Starting value |
| `onApply` | `(value: number) => void` | — |  |
| `onClose` | `() => void` | — |  |

## Tokens

`surfaceSunken`, `surfaceSoft`, `accentSoft`, `accent`, `highlightSoft`, `highlight`, `onAccent`, `danger`, `radius.lg`, `text.hero`

## Accessibility

- Keys are buttons with spoken names ("plus", "clear"); the result is a live region.

## Do and don't

- **Do:** Show the expression above the result.
- **Don't:** Use the highlight color for anything but Clear.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-keypad">
  <div class="ds-keypad__display"><div class="ds-keypad__expression">120 + 45 × 2</div><div class="ds-keypad__result ds-figure">210</div></div>
  <div class="ds-keypad__grid">
    <button class="ds-key ds-key--clear">C</button><button class="ds-key ds-key--operator">(</button><button class="ds-key ds-key--operator">)</button><button class="ds-key ds-key--operator">÷</button>
    <button class="ds-key">7</button><button class="ds-key">8</button><button class="ds-key">9</button><button class="ds-key ds-key--operator">×</button>
    <button class="ds-key">4</button><button class="ds-key">5</button><button class="ds-key">6</button><button class="ds-key ds-key--operator">−</button>
    <button class="ds-key">1</button><button class="ds-key">2</button><button class="ds-key">3</button><button class="ds-key ds-key--operator">+</button>
    <button class="ds-key">0</button><button class="ds-key">.</button><button class="ds-key" aria-label="Delete"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-backspace"/></svg></button><button class="ds-key ds-key--primary" aria-label="Apply"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg></button>
  </div>
</div>
```

## React Native

```tsx
<Keypad value={qty} onApply={setQty} onClose={closeKeypad} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Exact key layout above (the app's order may differ).

Reference: IOMoney src/shared/ui/calculator.tsx.
