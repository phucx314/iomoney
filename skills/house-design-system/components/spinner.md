# Spinner

**Group:** Feedback · [All components](README.md)

An indeterminate circular indicator for short waits, in the accent color.

## When to use

- Loading a screen's data, a running action in a header or button.

## When not to use

- Known progress: use Progress bar.
- Waits over a few seconds without explanation: add a line of text.

## Anatomy

- Ring: 20 (16 small, 32 large), 2.5px stroke, current color with a 25% track, 0.8s rotation

## Variants

| Variant | Description |
|---|---|
| accent | Default. |
| on color | Inherits `onAccent` / `onHero` inside buttons and the feature card. |

## Sizes

| Size | Spec |
|---|---|
| 16 | inside buttons, fields |
| 20 | headers |
| 32 | page loading |

## States

| State | Look and behaviour |
|---|---|
| default | Rotating. |
| pressed | Not applicable. |
| focus | Not applicable. |
| disabled | Not applicable. |
| loading | It is the loading state. |
| error | Replace with an error message. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `size` | `'sm' \| 'md' \| 'lg'` | 'md' |  |
| `color` | `string` | colors.accent |  |
| `label` | `string` | 'Loading' | Accessible name |

## Tokens

`accent`

## Accessibility

- `role="status"` with a label; slows down under reduced motion.

## Do and don't

- **Do:** Center page spinners in the content area.
- **Don't:** Show a spinner for under ~300ms; it flashes.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div style="display:flex;gap:24px;align-items:center;color:var(--ds-accent)">
  <span class="ds-spinner ds-spinner--sm" role="status" aria-label="Loading"></span>
  <span class="ds-spinner" role="status" aria-label="Loading"></span>
  <span class="ds-spinner ds-spinner--lg" role="status" aria-label="Loading"></span>
  <button class="ds-btn ds-btn--primary ds-btn--inline is-loading" aria-busy="true"><span class="ds-spinner ds-spinner--sm"></span><span class="ds-btn__label">Saving</span></button>
</div>
```

## React Native

```tsx
<ActivityIndicator color={theme.colors.accent} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- The CSS spinner's look (the app uses the platform indicator).

Reference: IOMoney Platform activity indicator in `accent` (application root, sync screen).
