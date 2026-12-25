# List row

**Group:** Display · [All components](README.md)

The row of every list: leading icon tile, a title that may wrap, a meta line, and a trailing figure, status or chevron.

## When to use

- Lists of items inside a list card.
- Settings and navigation (nav row).
- Label/value details (detail row).

## When not to use

- Rows outside a card (they lose their dividers and surface).

## Anatomy

- Row: padding `space.lg` 16 on **all four sides**, gap 12, `surface`; height = content + 32 (74 with a 42 tile), no min-height
- Leading: Icon tile 42 (optional badge), Avatar, or Selection mark, **top-aligned**: its top edge is level with the title's top edge, however many lines the title or subtitle take
- Title: 14/19 bold, up to 2 lines
- Meta: 12/16 medium `muted`, one line, parts joined by a 3px `placeholder` dot, 3 above; or a Subtitle (12/16 `muted`, 2 above) that may wrap to several lines
- Tags (optional): Row tags, 4 above
- Trailing: figure 14 (never wraps) or Pill, both on the title's first line; chevron 18 (or a switch) centered vertically; small marker below the figure (gap 3)
- Divider: 1px `divider` between rows
- Leading box for logos: when some rows lead with a wide logo plate (about 1.9 : 1) and others with a round icon, every row gets a box as wide as the plate, so the titles line up
- Needs attention (optional): the title takes the state's text color (`warning` soon, `dangerText` past or blocked) and one more meta line under the first says why (12/16 in the same color); the leading icon fades (`opacity.dimmed`) for an item that is closed
- Action line (optional): under the text, 8 above, starting where the text starts (leading width + 12): one tonal Pill button for the action that fits this item, then, pushed to the end, 32 round `surfaceSoft` icon buttons (`add` 17, `more` 18, in `accent`; hit slop 6 makes them 44). One line that never wraps; `more` opens a sheet with every action. Hidden in selection mode

## Variants

| Variant | Description |
|---|---|
| item row | As above. |
| nav row | Same 16 padding, icon tile radius `md` with icon 20, subtitle 2 above, chevron. When the tap does something other than the title says (a summary row that opens the only item waiting), name the row after the tap ("Review the Book club invite"). |
| detail row | Min 46, label 14 medium `muted` left, value 14 bold right, hairline divider. Leave out rows with no value instead of showing "-". |
| needs attention | Title in the state color plus a reason line, as above. |
| with action line | A short line of actions under the text, as above. |
| to-do row | A compact row for items waiting on the user (due soon, not logged yet): tile 32 centered on the row, title 1 line, meta up to 2 lines whose color says the state (past due `dangerText` bold, today `warning` bold, soon `muted`), joined with a typed " · ". The title stays `text`. Trailing: the one action as a Pill button ("Mark done"); the row tap opens the item or its list. An item that needs a second step gets the step's Pill button under the meta (8 above) and a 42 round `close` icon button in `muted` at the end to dismiss it (named "Don't log Dentist"). |
| child row | Under an opened parent: see Threaded list. |

## Sizes

| Size | Spec |
|---|---|
| item / nav | content + 32 (74 with a 42 tile) |
| to-do | tile 32, content + 32 |
| detail | 46 min |

## States

| State | Look and behaviour |
|---|---|
| default | `surface`. |
| pressed | `surfaceSoft` background (not while selected). |
| focus | Web: accent ring inside the card. |
| disabled | Opacity 0.45. |
| loading | Not applicable (load the list, not rows). |
| error | Not applicable (use a tag or status pill). |
| selected | `selection` background, and the leading mark itself turns into a Selected mark of the same size (an `accent` circle with a check at 45% of its size, stroke 2.6, `onAccent`), so selection shows in one spot on every row, nested rows too. In selection mode a tap toggles the row; a long press starts selection. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `title` | `string` | — |  |
| `meta` | `string[]` | — | Joined with a dot, one line, ellipsis at the end |
| `attention` | `{ tone: 'warning' \| 'danger', reason: string }` | — | Title color and a reason line |
| `accessibilityLabel` | `string` | title + meta | Nav rows whose tap differs from the title |
| `subtitle` | `string` | — | Free text under the title; may wrap |
| `leading` | `ReactNode` | — | IconTile, Avatar, or SelectedMark of the same size while selected |
| `trailing` | `ReactNode` | — | Figure, Pill or chevron |
| `tags` | `{ icon, label, color }[]` | — |  |
| `selected` | `boolean` | false |  |
| `last` | `boolean` | false | No divider |
| `onPress / onLongPress` | `() => void` | — | Nav rows take a long press too |
| `actions` | `ReactNode` | — | Action line under the text |

## Tokens

`surface`, `surfaceSoft`, `selection`, `accent`, `onAccent`, `divider`, `text`, `muted`, `placeholder`, `size.row`, `space.md`, `space.lg`

## Accessibility

- The row is one button; its name is the title plus meta and trailing value.
- Long-press actions must also be reachable another way (a menu).

## Do and don't

- **Do:** Let the title wrap and keep the trailing figure whole.
- **Do:** Keep the same 16 on top, bottom and both sides, whatever the content height.
- **Do:** Top-align the leading icon with the title; center only the chevron (or switch) at the end.
- **Do:** Keep a meta line to one line: shorten a list in it ("shared with Lan, Minh +2") and let the end ellipsize.
- **Do:** Give a short action a longer accessible name ("Remind Mai Khanh").
- **Don't:** Put two trailing figures in one row.
- **Don't:** Add a min-height that makes the top and bottom larger than the sides.
- **Don't:** Center the leading icon vertically: with a two-line subtitle it drifts away from the title.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-card ds-card--list">
  <div class="ds-row ds-row--action" role="button" tabindex="0">
    <span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-1)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-sprout"/></svg><span class="ds-icon-tile__badge" style="background:var(--ds-positive)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg></span></span>
    <span class="ds-row__body"><span class="ds-row__title">Water the plants</span><span class="ds-row__meta"><span>Home</span><i class="ds-row__dot"></i><span>Done 08:10</span></span></span>
    <span class="ds-row__trail"><span class="ds-pill ds-pill--positive">Done</span></span>
  </div>
  <div class="ds-row ds-row--action" role="button" tabindex="0">
    <span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-4)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-document"/></svg></span>
    <span class="ds-row__body"><span class="ds-row__title">Draft the brief for the design review</span><span class="ds-row__meta"><span>Work</span><i class="ds-row__dot"></i><span>Due 14:00</span></span>
      <span class="ds-tag-row"><span class="ds-tag"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-repeat"/></svg>Weekly</span></span></span>
    <span class="ds-row__trail"><span class="ds-figure">45 min</span><svg class="ds-icon ds-icon--14" style="color:var(--ds-warning)" aria-hidden="true"><use href="#ds-icon-star-filled"/></svg></span>
  </div>
  <div class="ds-row ds-row--action" role="button" tabindex="0">
    <span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-2)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-basket"/></svg><span class="ds-icon-tile__badge" style="background:var(--ds-negative)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-alert"/></svg></span></span>
    <span class="ds-row__body"><span class="ds-row__title">Buy groceries</span><span class="ds-row__meta"><span>Errands</span><i class="ds-row__dot"></i><span>Yesterday</span></span></span>
    <span class="ds-row__trail"><span class="ds-pill ds-pill--negative">Overdue</span></span>
  </div>
  <div class="ds-row ds-row--action" role="button" tabindex="0">
    <span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-5)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-suitcase"/></svg></span>
    <span class="ds-row__body"><span class="ds-row__title">Plan the weekend trip</span><span class="ds-row__subtitle">Book the train, pack the tent and check the weather for Saturday morning</span></span>
    <span class="ds-row__trail"><span class="ds-pill ds-pill--tertiary">Shared</span></span>
  </div>
</div>
<div class="ds-card ds-card--list">
  <div class="ds-row ds-row--nav ds-row--action" role="button" tabindex="0"><span class="ds-icon-tile" style="--ds-tile-color:var(--ds-info)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-bell"/></svg></span>
    <span class="ds-row__body"><span class="ds-row__title">Notifications</span><span class="ds-row__subtitle">Reminders, shared-list updates and a weekly summary every Sunday evening</span></span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-chevron-right"/></svg></div>
  <div class="ds-row ds-row--nav ds-row--action" role="button" tabindex="0"><span class="ds-icon-tile" style="--ds-tile-color:var(--ds-tertiary)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-palette"/></svg></span>
    <span class="ds-row__body"><span class="ds-row__title">Appearance</span><span class="ds-row__subtitle">Brand color, dark mode</span></span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-chevron-right"/></svg></div>
</div>
<div class="ds-card ds-card--list">
  <div class="ds-row"><span class="ds-avatar ds-avatar--42">MK</span>
    <span class="ds-row__body"><span class="ds-row__title">Mai Khanh</span><span class="ds-row__meta"><span>2 open tasks</span></span>
      <span class="ds-row__actions"><button class="ds-pill-btn"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-bell"/></svg>Remind</button><span class="ds-row__actions-end"><button class="ds-icon-btn ds-icon-btn--32" aria-label="Add a task for Mai Khanh"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-add"/></svg></button><button class="ds-icon-btn ds-icon-btn--32" aria-label="More for Mai Khanh"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-more"/></svg></button></span></span></span></div>
</div>
<div class="ds-card ds-card--list">
  <div class="ds-row ds-row--todo ds-row--action" role="button" tabindex="0"><span class="ds-icon-tile ds-icon-tile--32" style="--ds-tile-color:var(--ds-label-2)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-document"/></svg></span>
    <span class="ds-row__body"><span class="ds-row__title">Renew passport</span><span class="ds-row__lines is-late">3 days overdue · 12/11</span></span><button class="ds-pill-btn"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg>Mark done</button></div>
  <div class="ds-row ds-row--todo ds-row--action" role="button" tabindex="0"><span class="ds-icon-tile ds-icon-tile--32" style="--ds-tile-color:var(--ds-label-6)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-music"/></svg></span>
    <span class="ds-row__body"><span class="ds-row__title">Piano lesson</span><span class="ds-row__lines is-today">Due today</span></span><button class="ds-pill-btn"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg>Mark done</button></div>
  <div class="ds-row ds-row--todo ds-row--action" role="button" tabindex="0"><span class="ds-icon-tile ds-icon-tile--32" style="--ds-tile-color:var(--ds-label-4)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-book"/></svg></span>
    <span class="ds-row__body"><span class="ds-row__title">Return library books</span><span class="ds-row__lines">Due in 2 days · 17/11</span></span><button class="ds-pill-btn"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg>Mark done</button></div>
  <div class="ds-row ds-row--todo"><span class="ds-icon-tile ds-icon-tile--32" style="--ds-tile-color:var(--ds-label-8)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-people"/></svg></span>
    <span class="ds-row__body"><span class="ds-row__title">Team lunch</span><span class="ds-row__lines is-accent">Done 14/11 · not logged</span><span class="ds-row__actions"><button class="ds-pill-btn"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-edit"/></svg>Log it</button></span></span><button class="ds-icon-btn ds-icon-btn--plain-muted" aria-label="Don't log Team lunch"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-close"/></svg></button></div>
</div>
```

## React Native

```tsx
<Card variant="list">
  <ListRow leading={<IconTile icon="sprout" color={labelColor("Home")} badge="check" badgeTone="positive" />}
    title="Water the plants" meta={["Home", "Done 08:10"]} trailing={<Pill tone="positive" label="Done" />} onPress={open} />
</Card>
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Equal 16 padding on all sides with no min-height (the reference app uses 12 top/bottom, 16 sides and a 76 min height, so its rows get 17 or 12 on top and bottom against 16 at the sides).

Reference: IOMoney src/shared/ui/ledger.tsx (item row), src/shared/ui/layout.tsx (NavRow, DetailRow), src/shared/ui/common.ts, src/features/**/AccountsScreen.tsx (rows with a warning title and a reason line), src/features/**/accountLook.tsx (AccountMark box).
