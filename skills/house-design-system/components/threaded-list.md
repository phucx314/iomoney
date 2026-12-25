# Threaded list

**Group:** Display · [All components](README.md)

A parent row that opens in place onto its child rows, joined by a thin tree line: a spine down from the parent's mark and a rounded elbow into each child.

## When to use

- Items that belong to one parent and are read together: the tasks of a person, the parts of a shared item, the history of one entry.
- Up to two levels under the parent.

## When not to use

- Deep trees or file browsers.
- Children that make sense on their own: give them their own list.

## Anatomy

- Line: 1.5 `borderStrong`; the spine is centered on the parent's mark (16 + 42 / 2 = 37 from the card edge)
- Stem: inside the parent, from 4 under its mark to its bottom edge; drawn only while open
- Elbow into each child: radius 8, its arm stops 3 short of the child's content (gap 12 from the spine); it ends at the middle of the child's own mark
- Last child: no straight segment below its elbow, so the line ends in the curve
- Child row: content starts 12 right of the spine; min 52, padding 10 top and bottom, 16 right, gap 12, top-aligned; no dividers and no panel (the line and the indent show the level)
- Child text, one step down: mark 26 (or a 30 photo), title 13/18 semibold, meta 12/16 `muted` 3 below with its figure 13/16 bold on the same line; progress bar 4 (6 in the parent)
- Third level: its line hangs from the child's mark center; one-line rows, min 36, gap 8: date 12 `muted`, note 12 `text` (takes the width), figure 12 bold, right padding 52 so the figures line up with the ones above
- Branch end: 8 under the last child
- Chevron: `chevron-down` / `chevron-up` 17 in a 24 box, `subtle`, on the parent; child chevrons 16 with hit slop 12

## Variants

| Variant | Description |
|---|---|
| two levels | Parent and children. |
| three levels | A child opens onto its own history (starts folded). Empty: "No history yet." in 12 `muted`, one 36 line. |

## Sizes

| Size | Spec |
|---|---|
| child row | min 52 |
| third-level row | min 36 |

## States

| State | Look and behaviour |
|---|---|
| default | Line in `borderStrong`. |
| pressed | Pressing any piece of the line turns the whole branch's line `accent`. |
| focus | Web: accent ring on the parent row. |
| disabled | Not applicable. |
| loading | Not applicable. |
| error | Not applicable. |
| selected | Selection mode: a whole selected group tints its card with `selection`, edge to edge; a selected child tints only its own item (over the gutter, under the line), and two selected neighbours overlap by 1 so no seam shows. The parent is tinted only while folded. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `open` | `boolean` | false |  |
| `onToggle` | `() => void` | — | Parent tap, chevron and line |
| `lineX` | `number` | — | Spine x: the parent mark's center |
| `anchorY` | `number` | — | Each child: its mark's center |
| `gap` | `number` | 12 | Spine to child content |

## Tokens

`borderStrong`, `accent`, `subtle`, `muted`, `selection`, `space.md`, `space.lg`

## Accessibility

- The line is hidden from screen readers; the chevron stays and carries the open state.
- The fold tap area runs from 14 left of the line to 2 short of the content; the stem's is 28 wide.

## Do and don't

- **Do:** Open and close at once: the line and indent make the change clear without motion.
- **Do:** Line the child figures up with the parent's.
- **Don't:** Draw dividers between child rows.
- **Don't:** Remove the chevron because the line can be tapped.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-card ds-card--list">
  <div class="ds-row ds-row--action ds-thread__parent" role="button" tabindex="0" aria-expanded="true"><span class="ds-avatar ds-avatar--42">MK</span>
    <span class="ds-row__body"><span class="ds-row__title">Mai Khanh</span><span class="ds-row__meta"><span>3 tasks · 1 overdue</span></span></span>
    <span class="ds-thread__chevron"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-chevron-up"/></svg></span><span class="ds-thread__stem" aria-hidden="true"></span></div>
  <div class="ds-thread" style="--ds-thread-x:37px">
    <div class="ds-thread__item" style="--ds-thread-anchor:23px"><span class="ds-icon-tile ds-icon-tile--round ds-icon-tile--26" style="--ds-tile-color:var(--ds-danger)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-alert"/></svg></span>
      <span class="ds-thread__body"><span class="ds-thread__title">Book the venue</span><span class="ds-thread__meta"><span class="is-late">Overdue · 12/11</span><b>2 h</b></span></span></div>
    <div class="ds-thread__item" style="--ds-thread-anchor:23px"><span class="ds-icon-tile ds-icon-tile--round ds-icon-tile--26" style="--ds-tile-color:var(--ds-accent)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check"/></svg></span>
      <span class="ds-thread__body"><span class="ds-thread__title">Send the invitations</span><span class="ds-thread__meta"><span>Due 20/11</span><b>1 h</b></span></span></div>
    <div class="ds-thread__item is-last" style="--ds-thread-anchor:23px"><span class="ds-icon-tile ds-icon-tile--round ds-icon-tile--26" style="--ds-tile-color:var(--ds-tertiary)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-note"/></svg></span>
      <span class="ds-thread__body"><span class="ds-thread__title">Write the program notes</span><span class="ds-thread__meta"><span>Due 28/11</span><b>3 h</b></span></span></div>
  </div>
</div>
```

## React Native

```tsx
<TreeBranch lineX={37} open={open} onToggle={toggle}>
  {tasks.map((t, i) => (
    <TreeItem key={t.id} anchorY={10 + 13} last={i === tasks.length - 1} itemStyle={t.selected && styles.selected}>
      <ChildRow task={t} />
    </TreeItem>
  ))}
</TreeBranch>
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Web: the line is drawn with borders on each item, not measured SVG paths.

Reference: IOMoney src/shared/ui/tree.tsx (TreeBranch, TreeItem, TreeStem, TREE_LINE_WIDTH, TREE_GAP), src/features/**/DebtsScreen.tsx and DebtGroupRow.tsx (parent and child rows), src/features/**/DebtPaymentThread.tsx (third level).
