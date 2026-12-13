# Form

**Group:** Layout · [All components](README.md)

The fixed rhythm for every form: fields grouped in cards, label `space.label` (6) above control, `space.md` (12) between fields, 16 between cards, sticky Cancel + action.

## When to use

- Any create, edit or settings form.

## When not to use

- Free layouts with ad-hoc spacing.

## Anatomy

- Cards by topic, 16 apart; each: padding 16, gap 12
- Field: label → `space.label` 6 → control → (`space.xs` 4 → hint)
- Group heading: field label 8 above its first field; fields under it 12 apart
- Two short fields may share a row (equal width, gap 12)
- Checkbox rows and suggestion chips count as fields in the 12 rhythm
- Footer: Cancel (secondary) + action (primary), equal width, gap 12
- Form error (when saving fails for the whole form): first in the body, an `alert` icon 16 `danger` + 12/17 text in `dangerText`, icon on the first line as in Hint note; an error about one field goes under that field
- Fill from a scan (optional): first in the form, two Secondary buttons in a wrapping row (gap 8, each at least 40% wide): scan with the camera, pick a photo. What is read fills the fields and stays editable; a code that cannot be used leaves the form as it was, with a short message
- Optional part, folded: a fold row (14/20 bold `text`, chevron 18 `muted` down / up, 4 above and below, gap 8; `aria-expanded`) shows the fields under it. Nothing in it is asked for, and a saved value stays unless it is changed there
- Fields that apply only to some choices (a number only for some kinds) show and hide with that choice

## Variants

| Variant | Description |
|---|---|
| page modal form |  |
| sheet form | 1-3 fields, body gap 16. |
| with scan | A scan row first, for forms a printed code can fill (a contact or a ticket from its code). |

## Sizes

| Size | Spec |
|---|---|
| — |  |

## States

| State | Look and behaviour |
|---|---|
| default |  |
| pressed | Not applicable. |
| focus | One field focused at a time; the page scrolls it above the keyboard. |
| disabled | Save disabled until valid (or validate on Save). |
| loading | Save loading; fields read-only. |
| error | Each field shows its error; scroll to the first. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `—` | `` |  | A layout recipe; compose Card, Field, Select, Checkbox, Button |

## Tokens

`space.lg`, `space.md`, `space.sm`, `space.xs`

## Accessibility

- Every control has a visible label; errors are linked with `aria-describedby`; required fields say so in text.

## Do and don't

- **Do:** Put the most important field first (title, quantity, name).
- **Do:** Fold optional fields that most people skip, and say "(optional)" in the fold row.
- **Don't:** Place a label directly under the control above it.
- **Don't:** Ask for a value the app does not need; fold it instead.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-form" style="max-width:360px">
  <section class="ds-card">
    <div class="ds-field"><label class="ds-field__label" for="fm-1">Title</label><input class="ds-input" id="fm-1" value="Book the dentist"><div class="ds-field__hint">Keep it short; add details below.</div></div>
    <div class="ds-chip-group"><button class="ds-chip ds-chip--suggestion"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-sparkles"/></svg><span class="ds-chip__label">Call the clinic</span></button></div>
    <div class="ds-field-row">
      <div class="ds-field"><span class="ds-field__label">Due date</span><button class="ds-select"><span class="ds-select__value">11 Dec</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-calendar"/></svg></button></div>
      <div class="ds-field"><span class="ds-field__label">Time</span><button class="ds-select"><span class="ds-select__value">09:30</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-chevron-down"/></svg></button></div>
    </div>
  </section>
  <section class="ds-card">
    <div class="ds-form__group"><span class="ds-field__label">Reminders</span>
      <div class="ds-form__group-fields">
        <label class="ds-check" style="min-height:0"><input class="ds-check__input" type="checkbox" checked><span class="ds-check__box"></span><span class="ds-check__label">The day before</span></label>
        <label class="ds-check" style="min-height:0"><input class="ds-check__input" type="checkbox"><span class="ds-check__box"></span><span class="ds-check__label">One hour before</span></label>
      </div>
    </div>
  </section>
  <section class="ds-card">
    <button class="ds-fold" aria-expanded="false"><span>Starting count (optional)</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-chevron-down"/></svg></button>
  </section>
  <div class="ds-btn-row"><button class="ds-btn ds-btn--secondary">Cancel</button><button class="ds-btn ds-btn--primary">Save</button></div>
</div>
```

## React Native

```tsx
<PageModal title="New task" footer={…}>
  <Card><TextField label="Title" … /><SuggestionChips … /><DateField label="Due date" … /></Card>
  <Card><CheckboxRow label="The day before" … /></Card>
</PageModal>
```

Reference: IOMoney src/features/**/EditorModal.tsx (add-entry form), src/features/**/AccountsScreen.tsx (an editor sheet: scan row, fold row), src/features/**/SubscriptionSheets.tsx (FormProblem), src/shared/ui/common.ts (field).
