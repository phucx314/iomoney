# Bottom sheet

**Group:** Overlays · [All components](README.md)

A panel that slides up from the bottom for short tasks: pick, filter, edit a few fields. Drag the handle down or tap outside to close.

## When to use

- 1-3 fields, a list to pick from, filters, item actions.

## When not to use

- Long forms: use Page modal.
- Yes/no decisions: use Dialog.

## Anatomy

- Scrim: `overlay` (or the screen blurred and dimmed by `blurBackdrop`)
- Sheet: `surface`, top corners `sheet` 28, max 90% height, `shadow.floating`
- Handle: 44 x 5, `controlStrong`, 10 from the top
- Header: min 58, padding left 20 / right 12, title 20 extra-bold up to 2 lines then "…" (a help sheet's title is a whole question), actions gap 4 + close
- Body: padding 4 / 20 / 20, gap 16, scrolls
- Footer (optional): hairline top divider, padding 12 / 20 / 16 + safe area, buttons gap 12

## Variants

| Variant | Description |
|---|---|
| default |  |
| with footer |  |
| ask | Before something costly that is not destructive (a large download, one on mobile data): the title is the question ("Download on mobile data?"), one line on what and how big, an optional "Don't ask again" checkbox, footer Cancel + the action's verb. The remembered choice is also a switch in Settings, so it can be turned back. |
| help | A Help button's answer: no footer, 1–2 short lines (see Help button). |
| notice | Something changed without the user doing it (an option they used has locked, a setting fell back to its default): shown once. Body centered, gap 12, 12 below: a 64 round mark (`accent` soft tint, glyph 30 in `accent`), the statement in row-title type ("Sunrise locked again: no reading goal was completed in the last 30 days."), then one hint line saying how to get it back, ending with a period, without repeating the statement ("Complete a reading goal to unlock it again."). Footer: Secondary "Got it" + Primary to the place that fixes it ("See goals"). |
| celebration | Something was earned: title by what matters most ("Reward unlocked", else "Unlocked again", else "Goal completed"). Body centered, gap 12: a large Medal (88, zooms in over 420ms with a slight overshoot), a lead line 14 medium `subtle`, then one line per thing earned (stretch, gap 8; each padding 12, radius `lg`, `surfaceSoft`, a 32 round tinted icon with glyph 18, then the text in row-title type), fading in 260ms from below, 210ms + 90ms each after the medal. No confetti, no mascot; nothing moves with reduced motion. Footer: Secondary "See medals" (only when something new was earned) + Primary "Nice". |
| manage list | The user's saved things (groups, templates): rows padding 12 vertical, gap 8, 1px dividers; name 14 bold, a 12/16 `muted` line 2 below (up to 2 lines); trailing icon buttons edit (`accent`) and delete (`dangerText`). Rename happens in the row: a field, then compact Cancel + Save at the right (gap 8), Save disabled while empty. Delete asks first in a destructive Dialog. Empty: a hint "No saved groups." |

## Sizes

| Size | Spec |
|---|---|
| content height | up to 90% |

## States

| State | Look and behaviour |
|---|---|
| default | Slides up (220ms). |
| pressed | Not applicable. |
| focus | Focus moves into the sheet and is trapped there. |
| disabled | Not applicable. |
| loading | Body shows a Spinner; footer buttons loading. |
| error | Field errors inside; Callout for sheet-level errors. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `open` | `boolean` | — |  |
| `title` | `string` | — |  |
| `onClose` | `() => void` | — |  |
| `headerAction` | `ReactNode` | — |  |
| `footer` | `ReactNode` | — |  |
| `children` | `node` | — |  |

## Tokens

`surface`, `overlay`, `blurBackdrop`, `controlStrong`, `divider`, `radius.sheet`, `size.sheetHeader`, `shadow.floating`

## Accessibility

- `role="dialog"` + `aria-modal` + `aria-labelledby` the title; Escape and Back close it; focus returns to the opener.
- The phone's Back closes the open sheet first (asking about unsaved changes where there are any), and only then leaves the page.

## Do and don't

- **Do:** Keep the footer visible above the keyboard.
- **Do:** Close a sheet (and a Dialog or Page modal) left open on a page that another tab now covers: coming back shows the page, not a stale sheet.
- **Do:** Open a small helper on top of a sheet when it returns to it: a help sheet, the Keypad, or the sheet behind a picker's "Add …" (the new item is picked once saved). Back closes only the top one.
- **Don't:** Open a sheet from a sheet for anything else; replace its content instead.
- **Don't:** Offer "Don't ask again" for something large or destructive.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-scrim">
  <div class="ds-sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-t">
    <div class="ds-sheet__handle"></div>
    <div class="ds-sheet__header"><h2 class="ds-sheet__title" id="sheet-t">Move to list</h2><div class="ds-sheet__actions"><button class="ds-icon-btn" aria-label="Close"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-close"/></svg></button></div></div>
    <div class="ds-sheet__body">
      <div class="ds-chip-group"><button class="ds-chip is-selected"><span class="ds-chip__label">Home</span></button><button class="ds-chip"><span class="ds-chip__label">Work</span></button><button class="ds-chip"><span class="ds-chip__label">Errands</span></button></div>
    </div>
    <div class="ds-sheet__footer"><button class="ds-btn ds-btn--secondary">Cancel</button><button class="ds-btn ds-btn--primary"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg><span class="ds-btn__label">Move</span></button></div>
  </div>
</div>
```

## React Native

```tsx
<BottomSheet open={open} title="Move to list" onClose={close}
  footer={<><Button variant="secondary" label="Cancel" onPress={close} /><Button icon="check" label="Move" onPress={move} /></>}>
  <ChoiceChips options={lists} value={list} onChange={setList} />
</BottomSheet>
```

Reference: IOMoney src/shared/ui/sheets.tsx (BottomSheetModal).
