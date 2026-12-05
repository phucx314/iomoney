# Date field

**Group:** Inputs · [All components](README.md)

A Select-shaped button that shows a date and opens the platform date picker.

## When to use

- Picking one date (due date, start date).

## When not to use

- Ranges with presets: use a Filter button that opens a sheet.

## Anatomy

- Label above (`space.label`, 6)
- Button: field box, value 15 semiBold in the user's date format, calendar icon 18 `muted`

## Variants

| Variant | Description |
|---|---|
| date | Default. |
| time / datetime | Same box, clock or calendar icon. |

## Sizes

| Size | Spec |
|---|---|
| default | 48 |

## States

| State | Look and behaviour |
|---|---|
| default | Field box with the date. |
| pressed | As Select. |
| focus | As Text field while the picker is open. |
| disabled | Opacity 0.45. |
| loading | Not applicable. |
| error | As Text field (e.g. end before start). |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `label` | `string` | — |  |
| `value` | `Date` | — |  |
| `onChange` | `(date: Date) => void` | — |  |
| `mode` | `'date' \| 'time' \| 'datetime'` | 'date' |  |
| `min / max` | `Date` | — |  |

## Tokens

`As Select`

## Accessibility

- On the web, use `<input type="date">` styled as `.ds-input`, or a button that opens an accessible picker; announce the formatted date.

## Do and don't

- **Do:** Format with the platform and the user's language (06/12/2026, Dec 6, 2026).
- **Don't:** Make users type dates by hand.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-field">
  <span class="ds-field__label">Due date</span>
  <button class="ds-select"><span class="ds-select__value">Fri, 11 Dec 2026</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-calendar"/></svg></button>
</div>
<div class="ds-field">
  <label class="ds-field__label" for="f-date">Start (native input)</label>
  <input class="ds-input" id="f-date" type="date" value="2026-12-06">
</div>
```

## React Native

```tsx
<DateField label="Due date" value={due} onChange={setDue} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Time and datetime modes (the app only picks dates).

Reference: IOMoney src/shared/ui/inputs.tsx (DateField).
