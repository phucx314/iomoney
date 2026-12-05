# Empty state

**Group:** Feedback · [All components](README.md)

A centered small illustration, a title saying what is missing and one line saying how to fill it, with an optional action.

## When to use

- A list, search or section with nothing to show.

## When not to use

- Errors: say what failed (Callout or toast).

## Anatomy

- Column: centered, padding 20 x 16, gap 4
- Art: 120, from the product's domain (or a simple icon in a soft circle)
- Title: 15 bold `text`, 8 below the art
- Text: 13/18 `muted`, max width 260
- Action (optional): Button or Pill button, 12 below

## Variants

| Variant | Description |
|---|---|
| with art |  |
| compact | Icon in a 64 soft circle instead of art (house default). |

## Sizes

| Size | Spec |
|---|---|
| default | art 120 |

## States

| State | Look and behaviour |
|---|---|
| default | Static. |
| pressed | Not applicable. |
| focus | Not applicable. |
| disabled | Not applicable. |
| loading | Show a Spinner instead until data is known; never flash the empty state. |
| error | Use a Callout with a retry button instead. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `title` | `string` | — |  |
| `text` | `string` | — |  |
| `art` | `ReactNode` | — |  |
| `action` | `{ label, icon?, onPress }` | — |  |

## Tokens

`text`, `muted`, `text.bodyLarge`, `space.xl`, `space.lg`

## Accessibility

- Art is decorative; the title is plain text (or a heading inside a section).

## Do and don't

- **Do:** Tell the user the next step ("Add one above, or import a list.").
- **Don't:** Blame the user or use jokes about failure.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-card">
  <div class="ds-empty">
    <svg class="ds-empty__art" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" fill="var(--ds-accent-soft)"/><rect x="38" y="30" width="44" height="58" rx="8" fill="var(--ds-surface)" stroke="var(--ds-accent)" stroke-width="2.4"/><path d="M48 48h24M48 60h24M48 72h14" stroke="var(--ds-accent)" stroke-width="2.4" stroke-linecap="round"/><circle cx="86" cy="34" r="6" fill="var(--ds-highlight)"/></svg>
    <div class="ds-empty__title">No tasks yet.</div>
    <div class="ds-empty__text">Add one above, or import a list you already have.</div>
    <div class="ds-empty__action"><button class="ds-pill-btn"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-add"/></svg>Add a task</button></div>
  </div>
</div>
```

## React Native

```tsx
<EmptyState art={<ListArt size={120} />} title="No tasks yet." text="Add one above, or import a list you already have."
  action={{ label: "Add a task", icon: "add", onPress: addTask }} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Compact icon variant; the sample art (the app draws theme art).

Reference: IOMoney src/shared/ui/layout.tsx (EmptyState).
