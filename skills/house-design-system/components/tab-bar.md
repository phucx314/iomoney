# Tab bar

**Group:** Navigation · [All components](README.md)

A floating frosted pill of up to four tabs at the bottom, with the FAB beside it. Content scrolls underneath.

## When to use

- Apps with 2-4 top-level sections.

## When not to use

- More than 4 sections: rethink the structure or use a More tab.

## Anatomy

- Container: fixed bottom, padding 8 top / 16 sides / max(12, safe area) bottom, gap 12
- Pill: height 64, round, 1px `tabBarBorder`, live frosted glass, `shadow.floating`, padding 0 x 6, so every tab sits 6 inside the border on all sides
- Tab: height 50 (64 - 2 x (1 + 6)), round; icon 21 over label 11/14 bold, gap 3. Label room: the tab's width minus 8 a side (selected) or 4 a side (others)
- Widths: the selected tab is 1.5x each other tab; the others share one width. Widths follow which tab is selected, never the labels (narrow = inner / (count - 1 + 1.5); equal until the bar is measured)
- Highlight: one `tabActiveBackground` capsule that slides to the selected tab; `tabActive` icon (stroke 2.1) and label
- Long label: cut with 6 faded ends; the selected tab's label scrolls to show its end (below)
- FAB: 64 round `accent`, `add` 28 at stroke 2.4 in `onAccent`, 12 to the right; turns 45deg when its menu is open

## Variants

| Variant | Description |
|---|---|
| with FAB |  |
| without FAB | Pill takes the full width. |
| icons only | When any label, in a not-selected tab, would show less than 2 em between its fades (large system font), every tab shows its icon alone. Never mix icon-only and labelled tabs, and never switch between the two on a tab change. |

## Sizes

| Size | Spec |
|---|---|
| default | 64 bar, 50 tabs; at 360 wide with a FAB, about 79 selected and 53 others |

## States

| State | Look and behaviour |
|---|---|
| default | Inactive tabs in `tabInactive`. |
| pressed | No pressed style: the highlight moves at once on press. |
| focus | Web: accent ring on the tab. |
| disabled | Not applicable. |
| loading | Not applicable. |
| error | Not applicable. |
| selected | The highlight slides over in 220ms (ease 0.4, 0, 0.2, 1); widths change at once while each icon and label slide from their old centre to the new one. An interrupted switch carries on from where it is; the first layout jumps. The bar moves first, the screen changes on the next frame. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `tabs` | `{ id, icon, label, badge? }[]` | — | 2-4 |
| `current` | `string` | — |  |
| `onChange` | `(id) => void` | — |  |
| `fab` | `{ icon, label, onPress, expanded? }` | — |  |

## Tokens

`tabBarBorder`, `frosted`, `tabActive`, `tabActiveBackground`, `tabInactive`, `size.tabBase`, `shadow.floating`, `space.pageBottom`

## Accessibility

- `<nav>` with links (`aria-current="page"`) on the web; in RN each tab has role `tab`, `selected` state and its label as the accessible name.
- Tabs are 50 high.
- Labels grow with the system font size up to 1.5x; past the 2 em rule the bar goes icons-only and the names stay as accessible labels.
- The FAB says what it does now: "Open add menu" / "Close add menu".
- Reduced motion: the highlight jumps and no label scrolls.

## Do and don't

- **Do:** Give scroll pages 112 bottom padding so the last item clears the bar.
- **Do:** Long label: only the selected tab's cut label scrolls. Wait 220ms (the slide), pause 1400ms, move left to show the end at about 25 dp/s (at least 600ms a leg, ease in-out), pause 1400ms, move back; 3 times, then rest at the start. Cut labels in other tabs sit still at their start.
- **Don't:** Size tabs from their labels: a tab change would make every tab jump.
- **Don't:** Mix icon-only and labelled tabs in one bar.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div style="position:relative;height:96px;transform:translateZ(0)">
<nav class="ds-tab-bar" aria-label="Main">
  <div class="ds-tab-bar__pill">
    <a class="ds-tab" aria-current="page" href="#"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-grid"/></svg><span class="ds-tab__label">Home</span></a>
    <a class="ds-tab" href="#"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-list"/></svg><span class="ds-tab__label">Tasks</span></a>
    <a class="ds-tab" href="#"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-people"/></svg><span class="ds-tab__label is-cut"><span style="--ds-tab-travel:16px">Teammates</span></span></a>
    <a class="ds-tab" href="#"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-note"/></svg><span class="ds-tab__label">Notes</span></a>
  </div>
  <button class="ds-fab" aria-label="Open add menu"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-add"/></svg></button>
</nav>
</div>
```

## React Native

```tsx
<TabBar current={tab} onChange={setTab} tabs={[{ id: "home", icon: "grid", label: "Home" }, { id: "tasks", icon: "list", label: "Tasks" }]}
  fab={{ icon: "add", label: "Open add menu", onPress: openMenu }} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Web: the highlight is the selected tab's own background and the widths ease (flex-grow over 220ms) instead of one sliding capsule; the label scroll uses `--ds-tab-travel`, set from script (label width + 12 - room).

Reference: IOMoney src/shared/ui/navigation.tsx (TabBar).
