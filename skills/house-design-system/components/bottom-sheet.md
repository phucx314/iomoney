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
- Header: min 58, padding left 20 / right 12, title 20 extra-bold, actions gap 4 + close
- Body: padding 4 / 20 / 20, gap 16, scrolls
- Footer (optional): hairline top divider, padding 12 / 20 / 16 + safe area, buttons gap 12

## Variants

| Variant | Description |
|---|---|
| default |  |
| with footer |  |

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

## Do and don't

- **Do:** Keep the footer visible above the keyboard.
- **Don't:** Open a sheet from a sheet; replace its content instead.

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
