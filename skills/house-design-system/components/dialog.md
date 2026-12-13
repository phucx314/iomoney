# Dialog

**Group:** Overlays · [All components](README.md)

A centered card asking for one decision, with an icon, a question, the consequence and two buttons.

## When to use

- Confirming destructive or irreversible actions.
- A decision that must be made before going on.

## When not to use

- Information only: use Callout or Toast.
- A question that shows a size or remembers the answer ("Don't ask again"): use a Bottom sheet (ask).

## Anatomy

- Scrim: `confirmOverlay` (or blur + `blurBackdrop`), padding 20
- Card: radius `xl` 24, padding 20, gap 12, `shadow.floating`, max width 420
- Icon: 48 circle, tone mixed 14% over surface, icon 22 in the tone (warning for destructive, check otherwise)
- Title 20 extra-bold; message 14/20 `subtle`
- Actions: Secondary (Cancel) + Primary or Danger, gap 12, 8 above

## Variants

| Variant | Description |
|---|---|
| confirm | Accent tone, Primary button. |
| destructive | Danger tone, Danger button. |

## Sizes

| Size | Spec |
|---|---|
| default | max 420 wide |

## States

| State | Look and behaviour |
|---|---|
| default | Open. |
| pressed | Buttons as Button. |
| focus | Focus on the safe button (Cancel) for destructive dialogs. |
| disabled | Not applicable. |
| loading | Confirm button loading. |
| error | Not applicable. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `open` | `boolean` | — |  |
| `title` | `string` | — | A question |
| `message` | `string` | — | The consequence |
| `confirmLabel` | `string` | — | Same verb as the title |
| `cancelLabel` | `string` | 'Cancel' |  |
| `destructive` | `boolean` | false |  |
| `icon` | `IconName` | — |  |
| `onConfirm / onCancel` | `() => void` | — |  |

## Tokens

`confirmOverlay`, `surface`, `danger`, `accent`, `subtle`, `radius.xl`, `shadow.floating`

## Accessibility

- `role="alertdialog"`, labelled by the title and described by the message.

## Do and don't

- **Do:** Say whether Undo can bring it back.
- **Don't:** Use "OK" / "Yes" as the confirm label.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-scrim ds-scrim--center">
  <div class="ds-dialog ds-dialog--danger" role="alertdialog" aria-modal="true" aria-labelledby="dl-t" aria-describedby="dl-m">
    <span class="ds-dialog__icon"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-warning"/></svg></span>
    <h2 class="ds-dialog__title" id="dl-t">Delete this list?</h2>
    <p class="ds-dialog__message" id="dl-m">Its 12 tasks are deleted too. You can undo this for a few seconds.</p>
    <div class="ds-dialog__actions"><button class="ds-btn ds-btn--secondary"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-close"/></svg><span class="ds-btn__label">Cancel</span></button><button class="ds-btn ds-btn--danger"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-trash"/></svg><span class="ds-btn__label">Delete</span></button></div>
  </div>
</div>
```

## React Native

```tsx
<ConfirmDialog open={open} destructive title="Delete this list?" message="Its 12 tasks are deleted too."
  confirmLabel="Delete" onConfirm={remove} onCancel={close} />
```

Reference: IOMoney src/shared/ui/sheets.tsx (ConfirmDialog).
