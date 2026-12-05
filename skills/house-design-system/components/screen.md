# Screen

**Group:** Layout · [All components](README.md)

A scrolling page body: 16 side padding, 12 on top, 112 at the bottom for the floating tab bar, sections with headers.

## When to use

- Every main and sub-page.

## When not to use

- Modals (they have their own padding).

## Anatomy

- Background `background`
- Header (App or Screen header)
- Content: padding 12 / 16 / 112 + safe area
- Blocks 12 apart; sections start with a Section header (24 above, 12 below)
- Optional faint backdrop decoration behind everything

## Variants

| Variant | Description |
|---|---|
| with tab bar | 112 bottom padding. |
| without tab bar | 24 + safe area. |

## Sizes

| Size | Spec |
|---|---|
| phone | Design at 360 wide |
| web / tablet | One centered column, max ~560 (`.ds-column`) |

## States

| State | Look and behaviour |
|---|---|
| default |  |
| pressed | Not applicable. |
| focus | Not applicable. |
| disabled | Not applicable. |
| loading | Page spinner centered, or skeleton cards. |
| error | Callout at the top with a retry action. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `header` | `ReactNode` | — |  |
| `tabBar` | `boolean` | true | Bottom padding |
| `children` | `node` | — |  |
| `onScroll / scrollOffset` | `` | — | Restore position per tab |

## Tokens

`background`, `space.lg`, `space.md`, `space.pageBottom`, `space.xxl`

## Accessibility

- One `main` landmark; headers in order (h1 page, h2 sections).

## Do and don't

- **Do:** Keep the scroll position when switching tabs.
- **Don't:** Let content run under the tab bar without bottom padding.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-screen" style="max-width:360px">
  <header class="ds-screen-header"><button class="ds-icon-btn ds-icon-btn--bordered" aria-label="Back"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-chevron-left"/></svg></button><div class="ds-screen-header__titles"><h1 class="ds-screen-header__title">Insights</h1></div></header>
  <main class="ds-screen__content ds-screen__content--no-tabs">
    <div class="ds-callout ds-callout--accent"><span class="ds-callout__icon"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-sparkles"/></svg></span><div class="ds-callout__body"><div class="ds-callout__title">Steady week</div><div class="ds-callout__text">You finished something every day.</div></div></div>
    <div class="ds-section-header"><h2 class="ds-section-header__title" style="flex:1">This week</h2></div>
    <div class="ds-stat-row"><div class="ds-stat"><span class="ds-figure ds-stat__value">24</span><span class="ds-stat__label">Done</span></div><div class="ds-stat"><span class="ds-figure ds-stat__value">3</span><span class="ds-stat__label">Late</span></div><div class="ds-stat"><span class="ds-figure ds-stat__value">6h</span><span class="ds-stat__label">Focus</span></div></div>
  </main>
</div>
```

## React Native

```tsx
<ScrollScreen scrollOffset={offset} onScrollOffsetChange={setOffset}>…</ScrollScreen>
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Web max column width (~560).

Reference: IOMoney src/shared/ui/layout.tsx (ScrollScreen), src/shared/ui/common.ts (contentPad).
