# Screen header

**Group:** Navigation · [All components](README.md)

The header of every sub-page: bordered back button, one-line title and subtitle, optional right slot.

## When to use

- Pages reached from another page.

## When not to use

- Main tabs (App header) and modals (Page modal header).

## Anatomy

- Bar: height 60, padding 0 x 16, gap 12
- Back: bordered Icon button 42, chevron-left 20
- Title 20/26 extra-bold tight, one line; subtitle 12 medium `muted`
- Right slot: icon buttons or a spinner
- Decoration (page-header art) behind

## Variants

| Variant | Description |
|---|---|
| default |  |
| with actions |  |

## Sizes

| Size | Spec |
|---|---|
| default | 60 |

## States

| State | Look and behaviour |
|---|---|
| default | Static. |
| pressed | Back: opacity 0.7. |
| focus | As Icon button. |
| disabled | Not applicable. |
| loading | Spinner (20, accent) in the right slot while the page works. |
| error | Not applicable. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `title` | `string` | — |  |
| `subtitle` | `string` | — |  |
| `onBack` | `() => void` | — |  |
| `right` | `ReactNode` | — |  |

## Tokens

`size.secondaryHeader`, `text`, `muted`, `floatingBorder`, `frosted`

## Accessibility

- Title is the page's `h1`; back button named "Back".

## Do and don't

- **Do:** Use the subtitle for context ("3 lists").
- **Don't:** Wrap the title to two lines.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<header class="ds-screen-header">
  <button class="ds-icon-btn ds-icon-btn--bordered" aria-label="Back"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-chevron-left"/></svg></button>
  <div class="ds-screen-header__titles"><h1 class="ds-screen-header__title">Lists</h1><div class="ds-screen-header__subtitle">3 lists, 24 open tasks</div></div>
  <span class="ds-spinner" style="color:var(--ds-accent)" aria-label="Syncing"></span>
</header>
```

## React Native

```tsx
<ScreenHeader title="Lists" subtitle="3 lists, 24 open tasks" onBack={goBack} right={syncing ? <Spinner /> : null} />
```

Reference: IOMoney src/shared/ui/layout.tsx (ScreenHeader).
