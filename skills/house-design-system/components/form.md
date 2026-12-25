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
- Form error (when saving fails for the whole form): first in the body, an `alert` icon 16 `danger` + 13 semibold text in `dangerText`, gap 8, centered on the text, role alert; an error about one field goes under that field
- Fill from a scan (optional): first in the form, two Secondary buttons in a wrapping row (gap 8, each at least 40% wide): scan with the camera, pick a photo. What is read fills the fields and stays editable; a code that cannot be used leaves the form as it was, with a short message
- Optional part, folded: a fold row (14/20 bold `text`, chevron 18 `muted` down / up, 4 above and below, gap 8; `aria-expanded`) shows the fields under it. Nothing in it is asked for, and a saved value stays unless it is changed there
- Fields that apply only to some choices (a number only for some kinds) show and hide with that choice. A field that cannot apply right now gives its place to one line saying why (`info` 14 `muted` + 12/17 `muted` hint, gap 4, min 24), never a disabled field
- Essentials first: the first card holds only what must be filled in; a two-way choice that changes the meaning of everything below (which direction, which kind) sits on top as an untitled Segmented control
- Options line (the usual choices folded into one line): min 48, radius `lg`, gap 8: icon 18 `subtle` (`settings`; `lock` when they can no longer change), the current choices as short phrases joined by " · " (14/20 medium `text`, wraps; empty ones left out: "Paper copy · Today · Due 30/11"), chevron 16 `accent`. Tapping opens the choices in place; `aria-expanded`, named with the summary plus "Show more options"
- Second fold style, for a short tail of a form: "More" 14 bold `accent` + chevron 16 `accent`, gap 4, 8 above and below, at the start
- Live summary (optional): the one check of a calculated part, updated while typing: padding 12, radius `lg`, gap 8, icon 16; `surfaceSoft` with an `accent` icon and 14/20 medium `text` ("Split evenly: 3 people, 4 pages each"); when it blocks the save, `dangerSoft` with an `alert` icon and the text in `dangerText`
- Reveal on demand: a Pill button ("Save as a group", `add`) that turns into its field when tapped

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
| disabled | Either Save stays disabled until the form is valid (short forms whose one check is in view), or Save stays enabled and checks on press (long forms). |
| loading | Save loading; fields read-only. |
| error | Checked on Save: only the first field that blocks it gets one sentence in its error slot and the focus, which scrolls it into view; the message goes as soon as that field changes. A field without an error slot (a date button) gets the same red line under it. A form error at the top is cleared while a field error shows. |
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
- **Do:** Start a fold or options line open when it holds a saved value the user set (a due date).
- **Do:** Tell the user why Save did nothing, at the field, in one sentence.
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
<div class="ds-form" style="max-width:360px;margin-top:24px">
  <section class="ds-card">
    <div class="ds-segmented__track" role="radiogroup" aria-label="Direction"><button class="ds-segmented__item" role="radio" aria-checked="true">I host</button><button class="ds-segmented__item" role="radio" aria-checked="false">I join</button></div>
    <div class="ds-field"><label class="ds-field__label" for="fm-b">Book</label><input class="ds-input" id="fm-b" value="The Long Walk"></div>
    <div class="ds-field"><span class="ds-field__label">Shelf</span><div class="ds-field-reason"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-info"/></svg><span>Shared books keep the owner's shelf.</span></div></div>
    <div class="ds-field"><span class="ds-field__label">People</span><div class="ds-chip-group"><button class="ds-chip ds-chip--token" aria-label="Remove Mai Khanh"><span class="ds-chip__label">Mai Khanh</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-close"/></svg></button><button class="ds-chip ds-chip--token" aria-label="Remove Duc Anh"><span class="ds-chip__label">Duc Anh</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-close"/></svg></button></div></div>
    <div class="ds-live-summary"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-people"/></svg><span>Shared by 3 people: one week each.</span></div>
    <div><button class="ds-pill-btn"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-add"/></svg>Save as a group</button></div>
  </section>
  <section class="ds-card">
    <button class="ds-options-line" aria-expanded="false" aria-label="Paper copy · Today · Due 30/11. Show more options"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-settings"/></svg><span>Paper copy · Today · Due 30/11</span><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-chevron-down"/></svg></button>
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

Reference: IOMoney src/features/**/EditorModal.tsx (add-entry form), src/features/**/AccountsScreen.tsx (an editor sheet: scan row, fold row), src/features/**/SubscriptionSheets.tsx (FormProblem, first blocking field), src/features/**/DebtEditorModal.tsx (essentials first, options summary line, people tokens), src/features/**/DebtSplitSection.tsx (live summary, save as a group), src/shared/ui/common.ts (field).
