# Copy button

**Group:** Actions · [All components](README.md)

A small round button right after a value people paste elsewhere (a code, an ID); it shows a check for 2.5 s after copying.

## When to use

- A copyable value on a card, including cards that are also shared as an image.

## When not to use

- Copy as the main action of a screen: use Pill button or Button with the text "Copy ...".
- Copying something the user cannot see.

## Anatomy

- Line: the value, then the button, gap 8, centered vertically
- Button: 30 round, filled with the card's ink color at 20% over the card, icon `copy` 16 in the ink; 46 to tap (8 around it)
- After copying: icon `check` for 2.5 s, then `copy` again
- On a card captured as an image: hidden while capturing, keeping its place so nothing moves

## Variants

| Variant | Description |
|---|---|
| inline | Round icon button after the value. |
| with text | Pill button: `copy` "Copy ID", then `check` "Copied" for 2.5 s. |
| beside a field label | In a form, for the value typed in a field: the Help button's 22 circle at the end of the label line (`surfaceSoft`, `copy` 14 `muted`, 44 to tap), shown only when the field has a value. The field's hint says "Copied" until the value changes (Label icon button). |

## Sizes

| Size | Spec |
|---|---|
| default | 30 drawn, 46 to tap |
| label line | 22 drawn, 44 to tap, no taller than the label line |

## States

| State | Look and behaviour |
|---|---|
| default | Ink at 20% with the copy icon. |
| pressed | Opacity 0.82. |
| focus | Web: 2px outline in the ink color. |
| disabled | While the card is captured: invisible, place kept, not tappable. |
| loading | Not applicable. |
| error | If copying fails, a Toast says so (house default). |
| selected | Copied: check icon for 2.5 s. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `onCopy` | `() => void` | — | Copies and starts the 2.5 s check |
| `copied` | `boolean` | false |  |
| `hidden` | `boolean` | false | While the surface is captured |
| `ink` | `color` | `text` | The card's text color |

## Tokens

`text`, `radius.round`, `space.sm`

## Accessibility

- Named after what it copies ("Copy ID"), and the copy is announced ("Copied").
- On a card that is read as one image, offer the copy as an action on the card instead of a separate stop.

## Do and don't

- **Do:** Hide it while the card is captured, so a shared image shows no button.
- **Don't:** Put it on a card that is only drawn to be captured.
- **Don't:** Remove it from the layout when hiding it: the value would jump.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-card">
  <span class="ds-field__label">Member ID</span>
  <div class="ds-copy-line"><span class="ds-figure" style="font:700 21px/28px var(--ds-font-mono, ui-monospace, monospace);letter-spacing:.4px">4821 0937 6612</span><button class="ds-copy" aria-label="Copy member ID"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-copy"/></svg></button></div>
  <div class="ds-copy-line"><span class="ds-figure" style="font:700 21px/28px var(--ds-font-mono, ui-monospace, monospace);letter-spacing:.4px">4821 0937 6612</span><button class="ds-copy" aria-label="Copied"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg></button></div>
</div>
```

## React Native

```tsx
<CopyButton onCopy={() => copy(memberId)} copied={copied} hidden={capturing} ink={card.ink} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Focus outline, error toast and the "Copied" announcement.

Reference: IOMoney src/features/**/BankQrCard.tsx (onCopyNumber, numberCopied, copyHidden), src/features/**/paymentQrInfo.ts (useCopied), src/features/**/HelpTip.tsx (LabelIconButton), src/features/**/AccountsScreen.tsx (copyNumber).
