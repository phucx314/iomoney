# Callout

**Group:** Feedback · [All components](README.md)

A tinted card with a round icon, a title and a sentence: tips, warnings and insights inside a page.

## When to use

- Something the user should notice on this page (a warning, a tip, a status that needs attention).

## When not to use

- Transient confirmations: use Toast.
- Blocking decisions: use Dialog.

## Anatomy

- Card: radius `card`, padding 16, gap 12, solid tint of the tone (0.75x tint) with a 1px border (2x tint)
- Icon: 38 circle, a stronger tint, icon 20 in the tone
- Title 15/20 extra-bold `text`; text 13/18 `subtle`, 2 above

## Variants

| Variant | Description |
|---|---|
| info / positive / negative / warning / danger / tertiary / accent | Tone sets icon, background and border. |

## Sizes

| Size | Spec |
|---|---|
| default |  |

## States

| State | Look and behaviour |
|---|---|
| default | Static. |
| pressed | Tappable callouts: opacity 0.85. |
| focus | Web: accent ring. |
| disabled | Not applicable. |
| loading | Not applicable. |
| error | Danger or negative tone. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `tone` | `status tone` | 'info' |  |
| `icon` | `IconName` | — |  |
| `title` | `string` | — |  |
| `text` | `string` | — |  |
| `onPress` | `() => void` | — |  |

## Tokens

`status colors`, `tint`, `surface`, `text`, `subtle`, `radius.card`

## Accessibility

- Warnings use `role="status"` or `alert` only when they appear after an action.

## Do and don't

- **Do:** Lead with the fact, then what to do.
- **Don't:** Use more than one callout in a row.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-stack">
  <div class="ds-callout ds-callout--warning"><span class="ds-callout__icon"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-warning"/></svg></span><div class="ds-callout__body"><div class="ds-callout__title">Backup needs attention</div><div class="ds-callout__text">The last backup is 12 days old. Back up now to keep your lists safe.</div></div></div>
  <div class="ds-callout ds-callout--positive"><span class="ds-callout__icon"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-trending-up"/></svg></span><div class="ds-callout__body"><div class="ds-callout__title">Best week so far</div><div class="ds-callout__text">You finished 24 tasks, 6 more than your average.</div></div></div>
  <div class="ds-callout"><span class="ds-callout__icon"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-info"/></svg></span><div class="ds-callout__body"><div class="ds-callout__title">Shared lists</div><div class="ds-callout__text">People you invite can add and finish tasks.</div></div></div>
</div>
```

## React Native

```tsx
<Callout tone="warning" icon="warning" title="Backup needs attention" text="The last backup is 12 days old." onPress={openBackup} />
```

Reference: IOMoney src/shared/ui/layout.tsx (SignalCard).
