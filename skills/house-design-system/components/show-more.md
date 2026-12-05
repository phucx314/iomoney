# Show more

**Group:** Display · [All components](README.md)

The first rows of a list, then "Show N more" / "Show less" text buttons at the bottom of the card.

## When to use

- Long lists inside a card on an overview screen.

## When not to use

- Full list screens: render the whole list (virtualized).

## Anatomy

- Footer: padding 4 vertical (16 sides inside a list card)
- Note (optional): 12 medium `muted`, 4 above, about the hidden rows
- Buttons: min height 44, chevron 18 + 14 bold `accent`, gap 4; wrap with 16 between

## Variants

| Variant | Description |
|---|---|
| show all | One tap shows everything. |
| stepped | Each tap adds N rows. |

## Sizes

| Size | Spec |
|---|---|
| default | 44 high buttons |

## States

| State | Look and behaviour |
|---|---|
| default | "Show N more". |
| pressed | Opacity 0.7. |
| focus | Web: accent ring. |
| disabled | Not applicable. |
| loading | Not applicable. |
| error | Not applicable. |
| selected | Expanded: "Show less" appears. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `items` | `T[]` | — |  |
| `first` | `number` | — | Rows shown at first |
| `step` | `number` | — | Rows added per tap |
| `moreText` | `(count) => string` | — |  |
| `note` | `(hidden: T[]) => string` | — |  |
| `renderItem` | `(item, index, last) => node` | — |  |

## Tokens

`accent`, `muted`, `text.body`, `space.xs`, `space.lg`

## Accessibility

- Buttons say how many rows they add; move focus to the first new row.

## Do and don't

- **Do:** Say how many will appear ("Show 5 more").
- **Don't:** Hide the total count.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-card ds-card--list">
  <div class="ds-row"><span class="ds-icon-tile"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-note"/></svg></span><span class="ds-row__body"><span class="ds-row__title">First item</span></span></div>
  <div class="ds-row"><span class="ds-icon-tile"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-note"/></svg></span><span class="ds-row__body"><span class="ds-row__title">Second item</span></span></div>
  <div class="ds-show-more" style="border-top:1px solid var(--ds-divider)">
    <div class="ds-show-more__note">3 more are older than a month.</div>
    <div class="ds-show-more__buttons"><button class="ds-show-more__btn"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-chevron-down"/></svg>Show 5 more</button><button class="ds-show-more__btn"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-chevron-up"/></svg>Show less</button></div>
  </div>
</div>
```

## React Native

```tsx
<ShowMoreList items={items} first={5} step={5} moreText={(n) => `Show ${n} more`} renderItem={renderRow} />
```

Reference: IOMoney src/shared/ui/showMore.tsx (ShowMoreList).
