# Hint note

**Group:** Feedback · [All components](README.md)

A hint with a small icon in front. The icon sits centred on the hint's first line and stays there when the text wraps.

## When to use

- A footnote under a list or a card that states a rule or a limit.
- A side note on a setting that needs a signal, such as a blocked permission (warning icon).

## When not to use

- A field's hint: plain hint, no icon.
- Something to act on now: use Callout.

## Anatomy

- Row: icon box, then the text; gap `space.xs` 4, top-aligned
- Icon box: one hint line tall (17) with the hint's 4 top margin, so the icon (14; 16 for a warning) centres on line one; `muted`, or a status tone when it carries one
- Text: the hint style, 12/17 regular `muted`, wraps

## Variants

| Variant | Description |
|---|---|
| info | `info` icon, `muted`. |
| warning | `warning` icon 16 in `warning`; the text stays `muted`. Often followed by a button that fixes it ("Open settings"). |

## Sizes

| Size | Spec |
|---|---|
| default | icon 14 in a 17 box |

## States

| State | Look and behaviour |
|---|---|
| default | Static. |
| pressed | Not applicable. |
| focus | Not applicable. |
| disabled | Not applicable. |
| loading | Not applicable. |
| error | Warning variant. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `icon` | `IconName` | — |  |
| `text` | `string` | — |  |
| `color` | `string` | muted | The icon's color only |
| `iconSize` | `number` | 14 |  |

## Tokens

`muted`, `warning`, `text.label`, `space.xs`

## Accessibility

- The icon is decorative; when it carries a state (warning), the text says it too.

## Do and don't

- **Do:** Keep the tone on the icon and the text `muted`: small colored text reads poorly.
- **Do:** Centre the icon on the first line by giving it a box one line tall.
- **Don't:** Centre the icon on the whole block: over two lines it floats between them.
- **Don't:** Top-align a bare icon beside text that has a top margin: it sits above the first line.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-card ds-stack">
  <div class="ds-hint-note"><span class="ds-hint-note__icon"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-info"/></svg></span><p class="ds-hint-note__text">Only for sharing. These codes stay on this phone, except in a picture you send.</p></div>
  <div class="ds-hint-note" style="--ds-hint-note-color:var(--ds-warning)"><span class="ds-hint-note__icon"><svg class="ds-icon ds-icon--16" aria-hidden="true"><use href="#ds-icon-warning"/></svg></span><p class="ds-hint-note__text">Reminders are not allowed to show. Allow notifications in the phone's settings, then turn this on again.</p></div>
  <button class="ds-btn ds-btn--secondary"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-settings"/></svg><span class="ds-btn__label">Open settings</span></button>
</div>
```

## React Native

```tsx
<HintNote icon="info" text="Only for sharing. These codes stay on this phone." />
<HintNote icon="warning" iconSize={16} color={colors.warning} text="Reminders are not allowed to show…" />
```

Reference: IOMoney src/shared/ui/layout.tsx (HintNote), src/shared/ui/common.ts (hint, HINT_LINE).
