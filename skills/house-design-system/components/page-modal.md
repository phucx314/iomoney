# Page modal

**Group:** Overlays · [All components](README.md)

A full-screen modal for create/edit forms: big title, close button, scrolling cards, sticky Cancel + Save footer.

## When to use

- Creating or editing an item with several groups of fields.

## When not to use

- One or two fields: use Bottom sheet.

## Anatomy

- Page: `background`, slides up
- Header: 64, padding left 20 / right 12, title 24 extra-bold, bordered close Icon button, decoration behind
- Content: padding 8 / 16, gap 16 between cards, bottom padding 120 + safe area
- Footer: fixed, `surface`, hairline top divider, padding 12 / 16 / 16 + safe area, Secondary + Primary

## Variants

| Variant | Description |
|---|---|
| create | Title "New …". |
| edit | Title "Edit …"; may add a Danger action inside the content. |

## Sizes

| Size | Spec |
|---|---|
| full screen |  |

## States

| State | Look and behaviour |
|---|---|
| default | Open. |
| pressed | Not applicable. |
| focus | Focus goes to the first field (or the title). |
| disabled | Save disabled until valid. |
| loading | Save shows loading. |
| error | Field errors; scroll to the first one. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `open` | `boolean` | — |  |
| `title` | `string` | — |  |
| `closeLabel` | `string` | 'Close' |  |
| `onClose` | `() => void` | — |  |
| `footer` | `ReactNode` | — |  |
| `children` | `node` | — | Cards |

## Tokens

`background`, `surface`, `divider`, `space.modalBottom`, `text.display`

## Accessibility

- `role="dialog"` + `aria-modal`; closing asks to discard unsaved changes.

## Do and don't

- **Do:** Follow the form rhythm (see Form).
- **Don't:** Put Save in the header.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-page-modal" role="dialog" aria-modal="true" aria-labelledby="pm-t">
  <div class="ds-page-modal__header"><h2 class="ds-page-modal__title" id="pm-t">New task</h2><button class="ds-icon-btn ds-icon-btn--bordered" aria-label="Close editor"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-close"/></svg></button></div>
  <div class="ds-page-modal__content">
    <section class="ds-card">
      <div class="ds-field"><label class="ds-field__label" for="pm-1">Title</label><input class="ds-input" id="pm-1" placeholder="What needs doing?"></div>
      <div class="ds-field"><span class="ds-field__label">Due date</span><button class="ds-select"><span class="ds-select__value">Fri, 11 Dec 2026</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-calendar"/></svg></button></div>
    </section>
  </div>
  <div class="ds-page-modal__footer"><button class="ds-btn ds-btn--secondary"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-close"/></svg><span class="ds-btn__label">Cancel</span></button><button class="ds-btn ds-btn--primary"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-save"/></svg><span class="ds-btn__label">Save</span></button></div>
</div>
```

## React Native

```tsx
<PageModal open={open} title="New task" closeLabel="Close editor" onClose={close}
  footer={<><Button variant="secondary" icon="close" label="Cancel" onPress={close} /><Button icon="save" label="Save" onPress={save} /></>}>
  <Card>…</Card>
</PageModal>
```

Reference: IOMoney src/shared/ui/sheets.tsx (PageModal).
