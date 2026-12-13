# Toast

**Group:** Feedback · [All components](README.md)

A short accent message above the tab bar with an Undo action, gone after about 5 seconds.

## When to use

- Confirming something that just happened and can be undone (deleted, archived, moved).

## When not to use

- Errors that need a decision: use Dialog.
- Information that must stay: use Callout.

## Anatomy

- Bar: left/right 16, above the tab bar, min height 52, radius `lg`, padding 8 x 12, gap 8, `accent`, `shadow.raised`
- Icon: check-circle 18 `onAccent`
- Message: 14 semiBold `onAccent`, up to 2 lines
- Action: undo icon 16 + 14 extra-bold, padding 4 x 8, hit area +8
- Also kept: the same message goes to the notification list (the bell), linked to the item when there is one, so it can be found after the toast is gone; an undo writes its own "… undone" notice

## Variants

| Variant | Description |
|---|---|
| success / undo | `accent`. |
| danger | `danger` background for failures (house default). |

## Sizes

| Size | Spec |
|---|---|
| default | 52 min |

## States

| State | Look and behaviour |
|---|---|
| default | Fades in over 160ms; hides after 5s. |
| pressed | Action opacity 0.7. |
| focus | Web: ring on the action. |
| disabled | Not applicable. |
| loading | Not applicable. |
| error | Danger variant. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `message` | `string` | — |  |
| `actionLabel` | `string` | 'Undo' |  |
| `onAction` | `() => void` | — |  |
| `duration` | `number (ms)` | 5000 |  |
| `tone` | `'accent' \| 'danger'` | 'accent' |  |

## Tokens

`accent`, `onAccent`, `danger`, `onSignal`, `radius.lg`, `shadow.raised`, `size.tabBase`

## Accessibility

- Polite live region (`role="status"`); keep it up while focused or hovered; the action must also be reachable some other way for slow users.

## Do and don't

- **Do:** Write what happened in past tense ("Task deleted").
- **Do:** Send every undo toast through one helper that also writes the notification, so none is missed.
- **Don't:** Stack several toasts; replace the old one.
- **Don't:** Let the only trace of a change be a toast that disappears.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-toast" role="status" style="bottom:72px"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check-circle"/></svg><span class="ds-toast__message">Task deleted</span><button class="ds-toast__action"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-undo"/></svg>Undo</button></div>
<div class="ds-toast ds-toast--danger" role="status" style="bottom:12px"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-warning"/></svg><span class="ds-toast__message">Cannot save this task</span><button class="ds-toast__action">Retry</button></div>
```

## React Native

```tsx
<Toast message="Task deleted" actionLabel="Undo" onAction={restore} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Danger variant and Retry action (the app only has the Undo toast).

Reference: IOMoney src/shared/ui/undoToast.tsx (UndoToast), src/application/undoNotice.ts (makeShowUndo: toast + notification).
