# Segmented control

**Group:** Inputs · [All components](README.md)

2-4 equal segments in a round track; exactly one is active.

## When to use

- Switching between a few views or modes (Day / Week / Month).
- A required single choice with short labels.

## When not to use

- More than 4 options or long labels: use Select or Chips.

## Anatomy

- Title (optional): field label, `space.label` (6) above
- Track: `segmentTrack`, round, padding 4, gap 4
- Segment: equal width, min height 38, round, padding 4 x 8, 13 bold `subtle`, up to 2 lines
- Active segment: `segmentActive`, `onSegmentActive` text, `shadow.card`

## Variants

| Variant | Description |
|---|---|
| default |  |

## Sizes

| Size | Spec |
|---|---|
| default | 38 segments |

## States

| State | Look and behaviour |
|---|---|
| default | Inactive segments transparent. |
| pressed | Opacity 0.82. |
| focus | Web: accent ring on the segment. |
| disabled | Opacity 0.45 (whole control or one segment). |
| loading | Not applicable. |
| error | Not applicable. |
| selected | `segmentActive` fill and shadow. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `title` | `string` | — |  |
| `options` | `T[]` | — |  |
| `value` | `T` | — |  |
| `onChange` | `(value: T) => void` | — |  |
| `getLabel` | `(value: T) => string` | String |  |

## Tokens

`segmentTrack`, `segmentActive`, `onSegmentActive`, `subtle`, `shadow.card`, `radius.round`, `space.label`

## Accessibility

- Role `radiogroup` with `radio` segments (`aria-checked`), or `tablist`/`tab` when it switches views; arrow keys move between segments.

## Do and don't

- **Do:** Keep labels to one or two words.
- **Don't:** Use it for actions.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-segmented">
  <span class="ds-field__label">Show</span>
  <div class="ds-segmented__track" role="radiogroup" aria-label="Show">
    <button class="ds-segmented__item" role="radio" aria-checked="false">Day</button>
    <button class="ds-segmented__item" role="radio" aria-checked="true">Week</button>
    <button class="ds-segmented__item" role="radio" aria-checked="false">Month</button>
  </div>
</div>
```

## React Native

```tsx
<SegmentedControl title="Show" options={["day", "week", "month"]} value={range} onChange={setRange} getLabel={labelFor} />
```

Reference: IOMoney src/shared/ui/inputs.tsx (SegmentedControl).
