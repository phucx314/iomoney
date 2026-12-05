# Section header

**Group:** Navigation · [All components](README.md)

A title between groups of content on a scroll page, with an optional ornament and Pill button.

## When to use

- Splitting a long page into named sections.

## When not to use

- Inside cards: use the card title or a field label.

## Anatomy

- Row: gap 8, 24 above (8 for the first), 12 below
- Ornament (optional): 20 decorative glyph
- Title 18/24 extra-bold tight, up to 2 lines; subtitle 12 medium `muted`
- Action: Pill button on the right

## Variants

| Variant | Description |
|---|---|
| default |  |
| with ornament |  |
| first | 8 above |

## Sizes

| Size | Spec |
|---|---|
| default |  |

## States

| State | Look and behaviour |
|---|---|
| default | Static. |
| pressed | Action: as Pill button. |
| focus | Not applicable. |
| disabled | Not applicable. |
| loading | Not applicable. |
| error | Not applicable. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `title` | `string` | — |  |
| `subtitle` | `string` | — |  |
| `action` | `{ icon, label, onPress }` | — |  |
| `first` | `boolean` | false |  |
| `ornament` | `ReactNode` | — |  |

## Tokens

`space.xxl`, `space.md`, `space.sm`, `text`, `muted`

## Accessibility

- Title is an `h2` in the page outline.

## Do and don't

- **Do:** Keep titles short nouns ("Today", "Insights").
- **Don't:** Stack two section headers without content between them.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-section-header ds-section-header--first">
  <svg class="ds-icon ds-section-header__ornament" style="color:var(--ds-accent)" aria-hidden="true"><use href="#ds-icon-sprout"/></svg>
  <div class="ds-section-header__titles"><h2 class="ds-section-header__title">Today</h2><div class="ds-section-header__subtitle">3 tasks left</div></div>
  <button class="ds-pill-btn"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-add"/></svg>Add</button>
</div>
```

## React Native

```tsx
<SectionHeader title="Today" subtitle="3 tasks left" action={{ icon: "add", label: "Add", onPress: addTask }} first />
```

Reference: IOMoney src/shared/ui/layout.tsx (SectionHeader).
