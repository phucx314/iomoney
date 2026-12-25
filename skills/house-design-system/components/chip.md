# Chip

**Group:** Inputs · [All components](README.md)

Small round buttons in a wrapping group or on one scrolling line: choice chips pick one or many options; suggestion chips fill a field with a known value.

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
- Scrolling line (optional): one row, gap 8, no scroll bar, running to the screen's (or sheet's) edges: the container's side padding is taken back with a negative margin and given to the content, so the first chip lines up with the page and the last ends with the same room
- Suggestions above or below a field may get a hint line first (12/17 `muted`, 4 above the chips) saying where they come from ("From your recent places:")

## Variants

| Variant | Description |
|---|---|
| choice | Outlined; active = `segmentActive` fill and border, `onSegmentActive` text. |
| suggestion | Soft accent; tapping fills the related field. |
| choice, scrolling | A page's filter row (status: All, Active, Paused, Archived…): one line edge to edge; the chosen chip scrolls into view, only as far as needed and keeping the side room, also when it changes from elsewhere. |
| suggestion, scrolling | Presets that would wrap onto three lines or more (links, templates): one line edge to edge. |
| removable | The chosen people or items of a field, as tokens: min height 40, round, padding 0 10 0 12, `accentSoft`, name 14 bold `accent` (one line), then `close` 14 `muted` 4 after it (hit slop 4); wrap, gap 8. Tapping the token removes it, named "Remove Mai Khanh". When one cannot be removed, the field's hint says why, in `dangerText`. |

## Sizes

| Size | Spec |
|---|---|
| default | 36 (choice), 34 (suggestion); max width 100% |
| scrolling | Each chip hugs its label; the line is as wide as the screen |

## States

| State | Look and behaviour |
|---|---|
| default | As the variant. |
| pressed | Opacity 0.82 (`opacity.pressed`); a chosen choice chip does not dim. |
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
| `scroll` | `boolean` | false | One line that scrolls sideways |
| `inset` | `number` | the container's side padding | Scrolling: how far the line reaches past the container |

## Tokens

`border`, `surface`, `subtle`, `segmentActive`, `onSegmentActive`, `accentSoft`, `accent`, `radius.round`, `space.inset`, `space.label`, `space.sm`

## Accessibility

- Choice chips: `aria-pressed` (many) or radio semantics (one). Group gets a label.
- Every chip is a button; suggestion chips are named by their text.

## Do and don't

- **Do:** Truncate long labels inside the chip; the icon never shrinks.
- **Do:** Put a page's filter chips on one scrolling line that bleeds to the screen edges.
- **Do:** Keep the chosen chip in view when it changes.
- **Don't:** Wrap chip labels onto two lines.
- **Don't:** Let a filter row wrap onto several lines, or stop the scrolling line at the page padding (it looks cut off).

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
<div class="ds-chip-group">
  <button class="ds-chip ds-chip--token" aria-label="Remove Mai Khanh"><span class="ds-chip__label">Mai Khanh</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-close"/></svg></button>
  <button class="ds-chip ds-chip--token" aria-label="Remove Duc Anh"><span class="ds-chip__label">Duc Anh</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-close"/></svg></button>
</div>
<div class="ds-chip-scroller" role="group" aria-label="Status">
  <button class="ds-chip is-selected" aria-pressed="true"><span class="ds-chip__label">All</span></button>
  <button class="ds-chip" aria-pressed="false"><span class="ds-chip__label">Active</span></button>
  <button class="ds-chip" aria-pressed="false"><span class="ds-chip__label">Trial</span></button>
  <button class="ds-chip" aria-pressed="false"><span class="ds-chip__label">Paused</span></button>
  <button class="ds-chip" aria-pressed="false"><span class="ds-chip__label">Archived</span></button>
  <button class="ds-chip" aria-pressed="false"><span class="ds-chip__label">Ended</span></button>
</div>
```

## React Native

```tsx
<ChoiceChips options={tags} value={selected} onChange={setSelected} multiple />
<SuggestionChips items={recent} icon="sparkles" onPick={setTitle} />
<ChipScroller options={statuses} value={status} onChange={setStatus} label={statusLabel} />
<SuggestionChips items={presets} icon="link" onPick={setLink} scroll />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Multi-select mode (the app's choice chips pick one).
- Pressed look on wrapping choice chips (the app's ChipGroup has none; its scrolling line and suggestions use 0.82).

Reference: IOMoney src/shared/ui/inputs.tsx (ChipGroup, ChipScroller, SuggestionChips).
