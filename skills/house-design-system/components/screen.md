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
- List screen header block (optional): search, view tabs and filters over the list, 12 below; the list starts under it (its top padding is the block's height), so nothing moves when the block hides
- Back to top (long lists): a round frosted pill centered 8 above the tab bar line: min 40, 1px `floatingBorder`, `shadow.raised`, padding 0 12, gap 4, `arrow-up` 16 + "Top" 13 bold, both `accent`

## Variants

| Variant | Description |
|---|---|
| with tab bar | 112 bottom padding. |
| without tab bar | 24 + safe area. |
| hiding header block | Scrolling down 56 from where the scroll last turned hides the block (it slides up by its height and fades, 200ms ease-out cubic, and stops taking taps); scrolling up 56 shows it again. Within the block's own height from the top it always shows. Once the list has moved, a `background` fill fades in behind the block (120ms) so rows never show through. It stays shown while its search is focused, its filters are open, selection mode is on, or any sheet, dialog or page modal is open. With reduced motion it jumps. |
| with back to top | The pill shows past 520 of scroll and hides at the end of the list; it rises 10 and grows from 0.92 over 220ms. |
| pull to refresh | Main tabs: the system refresh control in `accent` on `surfaceRaised`, placed under the header block. One refresh at a time (a pull during one starts nothing); the spinner stays until it settles, with no minimum time and no text. A failure says so in a toast. |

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
| `pullToRefresh` | `boolean` | false | Main tabs |

## Tokens

`background`, `space.lg`, `space.md`, `space.pageBottom`, `space.xxl`

## Accessibility

- One `main` landmark; headers in order (h1 page, h2 sections).

## Do and don't

- **Do:** Keep the scroll position when switching tabs.
- **Do:** Hide only the header block on scroll; the tab bar and the page header stay.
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
    <div style="display:flex;justify-content:center;margin-top:8px"><button class="ds-back-to-top"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-arrow-up"/></svg>Top</button></div>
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

Reference: IOMoney src/shared/ui/layout.tsx (ScrollScreen pullToRefresh), src/shared/ui/common.ts (contentPad), src/shared/ui/collapsingHeader.tsx + src/shared/scrollReveal.ts (header block that hides, back to top), src/shared/ui/pullRefresh.tsx + src/shared/pullRefreshState.ts.
