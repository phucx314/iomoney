# Chip

**Group:** Inputs · [All components](README.md)

Small round buttons in a wrapping group: choice chips pick one or many options; suggestion chips fill a field with a known value.

## When to use

- Many short options (tags, filters).
- Recent or suggested values under a field.

## When not to use

- 2-4 exclusive options: use Segmented control.
- Read-only status: use Pill (tag).

## Anatomy

- Group: wrap, gap 8
- Choice chip: min height 36, round, padding 0 x `space.inset` (14), 1px `border`, `surface`, 13 bold `subtle`, one line with ellipsis
- Suggestion chip: min height 34, padding 0 x 12, `accentSoft`, 13 bold `accent`, optional icon 14 (gap `space.label`, 6)

## Variants

| Variant | Description |
|---|---|
| choice | Outlined; active = `segmentActive` fill and border, `onSegmentActive` text. |
| suggestion | Soft accent; tapping fills the related field. |

## Sizes

| Size | Spec |
|---|---|
| default | 36 (choice), 34 (suggestion); max width 100% |

## States

| State | Look and behaviour |
|---|---|
| default | As the variant. |
| pressed | Opacity 0.75. |
| focus | Web: accent ring. |
| disabled | Opacity 0.45. |
| loading | Not applicable. |
| error | Not applicable. |
| selected | Choice chip filled with `segmentActive`. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `options` | `T[]` | — |  |
| `value` | `T \| T[]` | — | One or many |
| `onChange` | `(value) => void` | — |  |
| `multiple` | `boolean` | false |  |
| `icon` | `IconName` | — | Suggestion chips |
| `onPick` | `(value) => void` | — | Suggestion chips |

## Tokens

`border`, `surface`, `subtle`, `segmentActive`, `onSegmentActive`, `accentSoft`, `accent`, `radius.round`, `space.inset`, `space.label`, `space.sm`

## Accessibility

- Choice chips: `aria-pressed` (many) or radio semantics (one). Group gets a label.

## Do and don't

- **Do:** Truncate long labels inside the chip; the icon never shrinks.
- **Don't:** Wrap chip labels onto two lines.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-chip-group" role="group" aria-label="Tags">
  <button class="ds-chip" aria-pressed="true"><span class="ds-chip__label">Home</span></button>
  <button class="ds-chip" aria-pressed="false"><span class="ds-chip__label">Work</span></button>
  <button class="ds-chip" aria-pressed="false"><span class="ds-chip__label">Errands</span></button>
  <button class="ds-chip" aria-pressed="false"><span class="ds-chip__label">Someday</span></button>
</div>
<div class="ds-chip-group">
  <button class="ds-chip ds-chip--suggestion"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-sparkles"/></svg><span class="ds-chip__label">Water the plants</span></button>
  <button class="ds-chip ds-chip--suggestion"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-sparkles"/></svg><span class="ds-chip__label">Call Lan</span></button>
</div>
```

## React Native

```tsx
<ChoiceChips options={tags} value={selected} onChange={setSelected} multiple />
<SuggestionChips items={recent} icon="sparkles" onPick={setTitle} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Multi-select mode (the app's choice chips pick one).

Reference: IOMoney src/shared/ui/inputs.tsx (ChoiceChips, SuggestionChips).
