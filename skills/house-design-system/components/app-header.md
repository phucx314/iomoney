# App header

**Group:** Navigation · [All components](README.md)

The header of main tabs only: avatar, a two-line greeting and bordered icon buttons, over optional decoration.

## When to use

- Top of each main tab.

## When not to use

- Sub-pages: use Screen header.

## Anatomy

- Bar: height 64, padding 0 x 16, gap 12
- Avatar 46 (button to the profile)
- Greeting: 12/15 semiBold `muted` over 18/22 extra-bold
- Actions: bordered Icon buttons, gap 8: an optional eye / eye-off ("Hide amounts" / "Show amounts") on tabs that show totals, notifications with a count Badge, settings
- Decoration behind, in the top-right corner

## Variants

| Variant | Description |
|---|---|
| default |  |

## Sizes

| Size | Spec |
|---|---|
| default | 64 |

## States

| State | Look and behaviour |
|---|---|
| default | Static. |
| pressed | Avatar and actions as Icon button. |
| focus | As Icon button. |
| disabled | Not applicable. |
| loading | Not applicable. |
| error | Not applicable. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `greeting` | `string` | — | Small line |
| `title` | `string` | — | Name or screen title |
| `avatar` | `ReactNode` | — |  |
| `actions` | `ReactNode` | — | Icon buttons |
| `decor` | `ReactNode` | — |  |

## Tokens

`size.appHeader`, `muted`, `text`, `floatingBorder`, `frosted`, `highlight`

## Accessibility

- `<header>` landmark; the greeting is not a heading, the screen title is (visually hidden if needed).

## Do and don't

- **Do:** Keep at most three actions.
- **Do:** One hide-amounts state for every tab with the eye: switching it on one hides the totals on all of them; it is remembered.
- **Don't:** Put search or tabs into it.
- **Don't:** Show the eye on a tab without amounts.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<header class="ds-app-header">
  <span class="ds-avatar" style="--ds-avatar-color:var(--ds-label-1)">S</span>
  <div class="ds-app-header__greeting"><span class="ds-app-header__small">Good morning,</span><span class="ds-app-header__name">Sam</span></div>
  <div class="ds-app-header__actions">
    <button class="ds-icon-btn ds-icon-btn--bordered" aria-label="Notifications, 3 unread"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-bell"/></svg><span class="ds-count-badge">3</span></button>
    <button class="ds-icon-btn ds-icon-btn--bordered" aria-label="Settings"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-settings"/></svg></button>
  </div>
</header>
```

## React Native

```tsx
<AppHeader greeting="Good morning," title="Sam" avatar={<Avatar name="Sam" />}
  actions={<><IconButton icon="bell" label="Notifications" variant="bordered" badge={3} /><IconButton icon="settings" label="Settings" variant="bordered" /></>} />
```

Reference: IOMoney src/shared/ui/navigation.tsx (AppHeader).
