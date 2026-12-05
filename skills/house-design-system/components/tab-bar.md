# Tab bar

**Group:** Navigation · [All components](README.md)

A floating frosted pill of up to four tabs at the bottom, with the FAB beside it. Content scrolls underneath.

## When to use

- Apps with 2-4 top-level sections.

## When not to use

- More than 4 sections: rethink the structure or use a More tab.

## Anatomy

- Container: fixed bottom, padding 8 top / 16 sides / max(12, safe area) bottom, gap 12
- Pill: height 64, round, 1px `tabBarBorder`, frosted glass, `shadow.floating`, padding 0 x 6
- Tab: equal width, height 52, round; icon 21 over label 11 bold, gap 2
- Active tab: `tabActiveBackground` capsule, `tabActive` icon (stroke 2.1) and label
- FAB: 64, 12 to the right

## Variants

| Variant | Description |
|---|---|
| with FAB |  |
| without FAB | Pill takes the full width. |

## Sizes

| Size | Spec |
|---|---|
| default | 64 |

## States

| State | Look and behaviour |
|---|---|
| default | Inactive tabs in `tabInactive`. |
| pressed | Opacity 0.7. |
| focus | Web: accent ring on the tab. |
| disabled | Not applicable. |
| loading | Not applicable. |
| error | Not applicable. |
| selected | Active capsule (`aria-current="page"`). |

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

- `<nav>` with links or a tablist; the current tab has `aria-current="page"`.
- Tabs are 52 high.

## Do and don't

- **Do:** Give scroll pages 112 bottom padding so the last item clears the bar.
- **Don't:** Hide labels; icons alone are ambiguous.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div style="position:relative;height:96px;transform:translateZ(0)">
<nav class="ds-tab-bar" aria-label="Main">
  <div class="ds-tab-bar__pill">
    <a class="ds-tab" aria-current="page" href="#"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-grid"/></svg><span class="ds-tab__label">Home</span></a>
    <a class="ds-tab" href="#"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-list"/></svg><span class="ds-tab__label">Tasks</span></a>
    <a class="ds-tab" href="#"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-people"/></svg><span class="ds-tab__label">People</span></a>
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

Reference: IOMoney src/shared/ui/navigation.tsx (TabBar).
