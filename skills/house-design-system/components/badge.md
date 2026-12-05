# Badge

**Group:** Display · [All components](README.md)

Small markers on another element: a count badge (unread) and a state badge on an icon tile.

## When to use

- Unread or pending counts on an icon button or tab.
- A state on an item's icon (done, overdue, incoming).

## When not to use

- Standalone labels: use Pill.

## Anatomy

- Count badge: min 18 circle, padding 0 x 4, `highlight`, 2px `badgeRing`, digits 10 extra-bold `onHighlight`, top-right at -2; "9+" above 9
- State badge: 18 circle, 2px `badgeRing`, glyph 11 stroke 2.6 `onSignal` on a status color, bottom-right at -4

## Variants

| Variant | Description |
|---|---|
| count |  |
| state |  |

## Sizes

| Size | Spec |
|---|---|
| default | 18 |

## States

| State | Look and behaviour |
|---|---|
| default | Visible when count > 0. |
| pressed | Not applicable. |
| focus | Not applicable. |
| disabled | Not applicable. |
| loading | Not applicable. |
| error | State badge in `negative`/`danger`. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `count` | `number` | — | Count badge |
| `max` | `number` | 9 | Shows "9+" above |
| `icon` | `IconName` | — | State badge |
| `tone` | `status tone` | — | State badge |

## Tokens

`highlight`, `onHighlight`, `badgeRing`, `onSignal`, `status colors`, `text.micro`

## Accessibility

- Add the count to the parent's name ("Notifications, 3 unread").

## Do and don't

- **Do:** Hide the count badge at zero.
- **Don't:** Use the accent color for count badges.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div style="display:flex;gap:24px;align-items:center">
  <button class="ds-icon-btn ds-icon-btn--bordered" aria-label="Notifications, 3 unread"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-bell"/></svg><span class="ds-count-badge">3</span></button>
  <button class="ds-icon-btn ds-icon-btn--bordered" aria-label="Messages, more than 9 unread"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-message"/></svg><span class="ds-count-badge">9+</span></button>
  <span class="ds-icon-tile"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check-circle"/></svg><span class="ds-icon-tile__badge" style="background:var(--ds-positive)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg></span></span>
  <span class="ds-icon-tile"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-document"/></svg><span class="ds-icon-tile__badge" style="background:var(--ds-warning)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-alert"/></svg></span></span>
</div>
```

## React Native

```tsx
<IconButton icon="bell" label="Notifications, 3 unread" variant="bordered" badge={3} onPress={openInbox} />
```

Reference: IOMoney src/shared/ui/navigation.tsx (unread badge), src/shared/ui/ledger.tsx (icon badge).
