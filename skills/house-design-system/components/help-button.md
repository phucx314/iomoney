# Help button

**Group:** Actions · [All components](README.md)

A small "?" beside a field label or a section title. It opens a small bottom sheet: the title is the question, the body answers it in one short sentence.

## When to use

- A term or a figure that needs one sentence of explanation (an estimate, how a score is worked out).
- The same 22 circle holds another label-line action, such as copying the field's value (label action).

## When not to use

- Saying how to fill the field: that is the hint under it.
- Anything the user must read to go on: put it in the hint or a callout.
- Long help: link to a help page.

## Anatomy

- Button: 22 circle `surfaceSoft`, icon `help` 14 `muted` (`accent` while its sheet is open). It takes only the label line's 16 of height (−3 above and below), so the row stays as tall as its text and the circle keeps clear of the box under the label; 44 to tap
- Place: at the end of a field's label line (gap 8; the label gives way first), or right after a section title or a figure's caption
- Help sheet: a Bottom sheet without footer. Title: the button's name, a whole question, up to 2 lines. Body: 1–2 sentences, 14/21 medium `subtle`, gap 8, 8 below
- Over another sheet it opens on top (as the Keypad does); close, backdrop, swipe or Back closes only the help
- One help at a time: opening another closes the first

## Variants

| Variant | Description |
|---|---|
| help | `help` icon; opens the help sheet. |
| label action | The same circle with another icon (`copy`) acting on the field's value; shown only when it can act (there is a value to copy). Its feedback goes in the field's hint ("Copied"). |

## Sizes

| Size | Spec |
|---|---|
| default | 22 drawn, icon 14, 44 to tap, 16 of layout height |

## States

| State | Look and behaviour |
|---|---|
| default | `muted` icon on `surfaceSoft`. |
| pressed | `opacity.pressed` 0.82. |
| focus | Web: accent ring. |
| disabled | Not applicable: leave the "?" out when there is nothing to explain. |
| loading | Not applicable. |
| error | Not applicable. |
| selected | Open: icon `accent`, `aria-expanded="true"`. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `label` | `string` | — | The question: the button's name and the sheet's title |
| `open` | `boolean` | — | The screen keeps the open state |
| `onPress` | `() => void` | — | Toggles; closing the sheet calls it too |
| `lines` | `string[]` | — | Help sheet: the answer, one sentence each |
| `icon` | `IconName` | 'help' | Label action variant |

## Tokens

`surfaceSoft`, `muted`, `accent`, `subtle`, `radius.round`, `radius.sheet`, `text.body`, `space.sm`

## Accessibility

- Named after the question ("What is the estimated time?"), with `aria-expanded` while open.
- The sheet is a dialog labelled by its title; focus returns to the button on close.
- A 44 target from a 22 circle: 11 of hit slop on each side.

## Do and don't

- **Do:** Write the label as the question people would ask ("How is this score worked out?").
- **Do:** Answer in one short sentence that says one thing, and do not repeat the field's hint.
- **Do:** Show the "?" only when there is something to explain (an estimate, an unusual unit).
- **Don't:** Point a bubble at the "?": it covers what it explains.
- **Don't:** Make the label line taller than the label, or let the circle touch the box under it.
- **Don't:** Put a help on every field.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div style="padding:16px">
<div class="ds-card ds-stack">
  <div class="ds-field">
    <div class="ds-field__label-line"><label class="ds-field__label" for="hb-time">Estimated time (min)</label><button class="ds-help-btn" aria-label="What is the estimated time?" aria-expanded="true"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-help"/></svg></button></div>
    <input class="ds-input" id="hb-time" inputmode="numeric" value="45">
    <div class="ds-field__hint">About 3 hours a week.</div>
  </div>
  <div class="ds-field">
    <div class="ds-field__label-line"><label class="ds-field__label" for="hb-id">Member ID</label><button class="ds-help-btn" aria-label="Copy member ID"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-copy"/></svg></button></div>
    <input class="ds-input" id="hb-id" inputmode="numeric" value="4821093766">
    <div class="ds-field__hint">Copied</div>
  </div>
</div>
</div>
<div class="ds-scrim">
  <div class="ds-sheet" role="dialog" aria-modal="true" aria-labelledby="hb-t">
    <div class="ds-sheet__handle"></div>
    <div class="ds-sheet__header"><h2 class="ds-sheet__title" id="hb-t">What is the estimated time?</h2><div class="ds-sheet__actions"><button class="ds-icon-btn" aria-label="Close"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-close"/></svg></button></div></div>
    <div class="ds-sheet__body"><div class="ds-help-lines"><p>Worked out from your last five times; type another number if you prefer.</p></div></div>
  </div>
</div>
```

## React Native

```tsx
<TextField label="Estimated time (min)" value={minutes} onChange={setMinutes}
  labelAction={<HelpButton open={help} onPress={() => setHelp(!help)} label="What is the estimated time?" />} />
{help ? <HelpSheet lines={["Worked out from your last five times; type another number if you prefer."]} /> : null}
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Focus ring and focus return on the web.

Reference: IOMoney src/features/**/HelpTip.tsx (HelpButton, HelpNote, LabelIconButton, HELP_BUTTON, LABEL_LINE), src/shared/ui/inputs.tsx (FieldLabel, labelAction), src/shared/ui/sheets.tsx (two-line title).
