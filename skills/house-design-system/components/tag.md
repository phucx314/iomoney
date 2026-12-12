# Pill and tag

**Group:** Display · [All components](README.md)

Read-only labels: a status pill (colored text on its soft tint) and a quieter row tag (icon + text on `surfaceSoft`).

## When to use

- Status of an item (Done, Overdue, Shared).
- Extra facts under a row title (Weekly, Upcoming).

## When not to use

- Anything tappable: use Chip or Pill button.

## Anatomy

- Status pill: min height 24, round, padding 0 x 10, icon 12 + caption 11 bold, tone color on its tint
- Row tag: padding 1 x 6, round, `surfaceSoft`, 1px `border`, icon 11 in the tone color + 11 bold `subtle`
- Tag row: wrap, gap 4, 4 above

## Variants

| Variant | Description |
|---|---|
| pill: positive / negative / warning / info / tertiary / neutral |  |
| tag |  |

## Sizes

| Size | Spec |
|---|---|
| pill | 24 |
| tag | ~17 |

## States

| State | Look and behaviour |
|---|---|
| default | Static. |
| pressed | Not applicable. |
| focus | Not applicable. |
| disabled | Not applicable. |
| loading | Not applicable. |
| error | Use the negative or danger tone. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `label` | `string` | — |  |
| `tone` | `'positive' \| 'negative' \| 'warning' \| 'info' \| 'tertiary' \| 'neutral' \| 'accent'` | 'accent' |  |
| `icon` | `IconName` | — |  |

## Tokens

`status colors`, `tint`, `surfaceSoft`, `border`, `subtle`, `text.caption`

## Accessibility

- Plain text; never rely on its color alone.

## Do and don't

- **Do:** One or two words.
- **Do:** Status of something with a lifecycle (a plan, a subscription, a membership): in use `positive`, trial `warning`, not renewing / ending `negative`, paused and ended `neutral`. Take the role's own pair (`positiveSoft`, `warningSoft`, `negativeSoft`, `neutralSoft` under the role color), not a tint computed in the screen.
- **Do:** Use the shared Pill: a screen-made badge drifts in height and padding.
- **Don't:** Uppercase pill text.
- **Don't:** Grey a status with `muted` on a tint of `muted`: it reads under 4.5:1 in light palettes; `neutral` on `neutralSoft` is the quiet pair.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div style="display:flex;flex-wrap:wrap;gap:8px">
  <span class="ds-pill ds-pill--positive"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg>Done</span>
  <span class="ds-pill ds-pill--negative">Overdue</span>
  <span class="ds-pill ds-pill--warning">Due soon</span>
  <span class="ds-pill ds-pill--info">In review</span>
  <span class="ds-pill ds-pill--tertiary"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-people"/></svg>Shared</span>
  <span class="ds-pill ds-pill--neutral">Draft</span>
</div>
<div class="ds-tag-row">
  <span class="ds-tag"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-repeat"/></svg>Weekly</span>
  <span class="ds-tag" style="--ds-tag-color:var(--ds-warning)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-calendar"/></svg>Upcoming</span>
  <span class="ds-tag" style="--ds-tag-color:var(--ds-subtle)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-lock"/></svg>Private</span>
</div>
```

## React Native

```tsx
<Pill tone="positive" icon="check" label="Done" />
<Tag icon="repeat" label="Weekly" color={theme.colors.accent} />
```

Reference: IOMoney src/shared/ui/layout.tsx (Pill), src/shared/ui/ledger.tsx (row Tag).
