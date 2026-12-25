# Card

**Group:** Display · [All components](README.md)

The basic surface: solid `surface`, radius 20, hairline border, faint tinted shadow. Groups related content.

## When to use

- Any group of content or fields.
- Lists (list card) and settings groups (rows card).

## When not to use

- The screen's headline figure: use Feature card.
- Nesting cards inside cards.

## Anatomy

- Surface: `surface`, radius `card`, hairline `border`, `shadow.card`
- Padding 16; gap 12 between children
- Optional title 20 extra-bold

## Variants

| Variant | Description |
|---|---|
| default | Padding 16, gap 12. |
| list | No padding, clipped: rows bring their own 16 on every side. |
| rows | Children separated by 1px `divider`, each with 16 above and below (the card gives 16 at the sides), so every side is 16. |
| soft | `surfaceSoft`, no shadow: secondary panels inside forms. |
| rows: empty note | No rows yet: one `muted` 14 medium line in their place ("Nothing shared with this group yet.") with a row's 16 above and below, never a bare line against the card's edges. |
| rows: footer | Content after the last row (a button, a show-more): 16 below, 12 between its children. |
| tinted | A summary card colored by its state: the state's soft color at 0.7 opacity over `surface`. A full-width total on its own line (17 extra-bold, line 24, fitted down to 14, never broken) in the state color (mixed 62% toward `text` in light), 12/16 `subtle` sub-lines 2 above, then the buttons: compact, gap 8, each growing to share the row and taking a full line each when they wrap. |

## Sizes

| Size | Spec |
|---|---|
| default | Full width of the column |

## States

| State | Look and behaviour |
|---|---|
| default | Static surface. |
| pressed | Tappable cards: opacity 0.85. |
| focus | Web: accent ring. |
| disabled | Opacity 0.45. |
| loading | Keep the card, show a Spinner or Progress bar inside. |
| error | Use a Callout inside the card. |
| selected | In selection mode a whole selected card (a group of rows) fills with `selection`, edge to edge, no ring. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `variant` | `'default' \| 'list' \| 'rows' \| 'soft' \| 'tinted'` | 'default' |  |
| `tone` | `'positive' \| 'negative' \| 'warning' \| 'accent'` | — | Tinted card |
| `empty` | `string` | — | Rows card: the note shown when there are no rows |
| `title` | `string` | — |  |
| `onPress` | `() => void` | — | Makes the whole card a button |
| `children` | `node` | — |  |

## Tokens

`surface`, `border`, `shadow.card`, `radius.card`, `space.lg`, `space.md`, `divider`, `surfaceSoft`

## Accessibility

- Tappable cards are one button with a clear name; avoid buttons inside a tappable card.

## Do and don't

- **Do:** Stack cards with 12 between them (16 in forms).
- **Don't:** Use transparent or gradient cards over decoration.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-stack">
  <section class="ds-card"><h3 class="ds-card__title">Card title</h3><p style="margin:0;color:var(--ds-subtle)">A card holds related content with 16 padding and 12 between children.</p></section>
  <section class="ds-card ds-card--rows">
    <div class="ds-detail"><span class="ds-detail__label">List</span><span class="ds-detail__value">Home</span></div>
    <div class="ds-detail"><span class="ds-detail__label">Due</span><span class="ds-detail__value">Fri, 11 Dec</span></div>
  </section>
  <section class="ds-card ds-card--rows"><p class="ds-card__note">Nothing shared with this group yet.</p></section>
  <section class="ds-card ds-card--tinted" style="--ds-card-tone:var(--ds-positive);--ds-card-tone-soft:var(--ds-positive-soft)">
    <div><div class="ds-card__total">Mai Khanh has 3 tasks for you</div><div class="ds-card__sub">2 due this week · last update 14/11</div></div>
    <div class="ds-card__buttons"><button class="ds-btn ds-btn--primary ds-btn--compact"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-bell"/></svg><span class="ds-btn__label">Send a reminder</span></button><button class="ds-btn ds-btn--secondary ds-btn--compact"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-share"/></svg><span class="ds-btn__label">Share the list</span></button></div>
  </section>
</div>
```

## React Native

```tsx
<Card title="Details"><DetailRow label="List" value="Home" /><DetailRow label="Due" value="Fri, 11 Dec" last /></Card>
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- The soft and tinted variant names (the app uses them without naming them).

Reference: IOMoney src/shared/ui/common.ts (card, listCard, rowsCard), src/shared/ui/layout.tsx (Card, ListCard).
