---
name: house-design-system
description: The user's house design system - one shared visual language for every app and website they build (mobile or web, any product domain). Covers color roles and palettes in light and dark, type, spacing, radii, shadows, component anatomy and states, layout, key-figure display, decoration principles, voice, and ready-to-copy tokens.css / tokens.json. Use whenever building or restyling UI, screens, components, themes, a landing page or a prototype for any of the user's new or existing projects, so they all share the same style, or when the user mentions "house style", "our design system" or "keep the style consistent".
---

# House design system

A calm, friendly, modern visual language: an off-white (or deep dark) canvas, solid cards with
soft tinted shadows, pill-shaped buttons, one rounded grotesque typeface, heavy tabular figures
for the numbers that matter, a single accent color, and optional quiet illustration in corners.
It suits any product: a task manager, a recipe app, a booking site, a dashboard.

The skill describes a **style**, not an app. Bring the domain (content, icons, motifs, copy)
from the product you are building; take the tokens, components, spacing and rules from here.

## Files

| File | Read it when |
|---|---|
| `scripts/make-palette.js <#hex> --name app` | **Starting any new app**: makes the full light/dark palette from the app's brand color, checks contrast, writes CSS + JSON |
| `tokens.css` + `components.css` | Building for the web: include both (+ your palette CSS); every component has `.ds-*` classes. `data-palette` / `data-scheme` on `<html>` |
| `tokens.json` | Any other stack (React Native, Flutter, SwiftUI, Tailwind config) |
| `components/README.md` → `components/<name>.md` | Building any component: 50 pages (anatomy, variants, states, API, tokens, accessibility, web + RN code), grouped Actions / Inputs / Display / Navigation / Feedback / Overlays / Layout |
| `icons/` (`sprite.svg`, `svg/*.svg`, `icons.json`, `README.md`) | You need an icon (141, searchable by tag) or must draw a new one in the same style |
| `docs/index.html` | Browsing everything with live demos; pick any brand color and dark mode to preview, copy the palette CSS (open the file directly) |
| `references/tokens.md` | You need a value: type scale, spacing, radii, sizes, shadows, icons, color roles |
| `references/palettes.md` | Exact colors of the default (Slate) and of the reference app's example palettes |
| `references/layout-patterns.md` | Laying out a screen or form, showing key figures, large text, long translations |
| `references/theme-and-art.md` | The palette recipe behind the script, decoration and motion |
| `references/copy-voice.md` | Writing labels, buttons, errors, empty states, hints |
| `references/web-mapping.md` | Translating tokens and components to CSS (or from React Native) |
| `scripts/` | `gen-tokens.js`, `gen-icons.js` refresh tokens and icons from the reference implementation; `build-docs.js` rebuilds `components/` and `docs/` from `docs-data-*.js` |

## Core principles

1. **Semantic tokens only.** Components read roles (`surface`, `accent`, `positive`,
   `space.md`, `radius.card`), never raw hex or numbers. A palette is a new set of values for
   the same roles, in light and dark. Changing palette never moves anything.
2. **One typeface; weight does the work.** Bricolage Grotesque 400-800. Titles and key figures
   use 800 with tight tracking; labels and buttons 700; body 400-500. One size scale:
   10, 11, 12, 14, 15, 17, 20, 26, 32.
3. **A 4-based spacing scale with fixed rhythms** (two named in-between steps: `space.label` 6,
   `space.inset` 14): 16 screen padding and card padding, 12 between things inside a card,
   `space.label` from a field label to its control, 16 between cards in a
   form, 24 above a section header.
4. **Soft and rounded, not bubbly.** Cards radius 20 with a hairline border and a faint shadow
   tinted by the palette; inputs radius 16; buttons, chips, search and tab bar fully round.
   Controls 48 high; list rows padded 16 on all four sides.
5. **Key figures are treated with care.** Counts, totals, scores, prices, times: tabular
   800-weight figures, one line, never broken; when space runs out, shrink to a floor, then
   switch to a compact form (1.5K, 2.4M). When a figure has a direction, show a sign and use
   `positive` / `negative`.
6. **Solid surfaces over decoration.** Illustration lives in corners, headers, the feature card
   and empty states, behind solid or frosted surfaces; it never carries meaning and never sits
   under text. Its motifs come from the product's own domain.
7. **One accent per palette** for primary actions, focus and active states; a second, clearly
   different highlight hue only for attention marks; status colors (positive, negative,
   warning, info, danger, tertiary) each with a soft tint.
8. **Built for a 360px phone, any language, large text.** Everything fits at 360 in the
   longest supported language with the system font enlarged; boxes grow (min-height), labels
   wrap to two lines, only key figures shrink.
9. **Plain, calm copy.** Sentence case, verbs on buttons, errors that say what failed, empty
   states that say what to do next.

## How to apply

1. **Palette from the brand color.** For a new app, run
   `node scripts/make-palette.js <brand hex> --name <app>`: it generates every role in light and
   dark and checks contrast (a red brand gets a gold action color, by rule). Include the CSS and
   set `data-palette="<app>"`. No brand color yet: use the default Slate. Do **not** pick one of
   the reference app's example palettes (jungle, desert, beach…); they only show what a palette
   may look like. Dark is always its own palette, not an inversion.
2. **Tokens and components.** Web: include the Bricolage Grotesque font, `tokens.css`,
   `components.css`, and paste `icons/sprite.svg` once in `<body>`; then use the `.ds-*` classes
   and `var(--ds-*)`. Other stacks: load `tokens.json` into your theme object with the same role
   names and follow the component pages' RN API.
3. **Screen layout** on the 360 grid (`references/layout-patterns.md`): 16 side padding, header
   (64 main / 60 sub-page), content, 112 bottom padding when a floating tab bar is present.
4. **Components** from `components/<name>.md`: copy their padding, gaps, heights and
   states exactly instead of eyeballing. Reuse an existing component before inventing one.
5. **Icons**: `<svg class="ds-icon"><use href="#ds-icon-name"/></svg>` (sizes `ds-icon--11` to
   `--28`). Search `icons/icons.json` or the docs; new icons follow `icons/README.md`.
6. **Forms**: group fields into cards (padding 16, gap 12), label 6 above each control, cards
   16 apart, a sticky footer with Cancel + the primary action.
7. **Key figures**: `.ds-figure`, tabular, one line; sign and positive/negative color only when
   the number has a direction.
8. **Decoration** (optional): motifs from the product's domain, placed in the header corner,
   faint on the backdrop, at the edge of the feature card, as a tiny ornament before section
   titles, and as a small scene in empty states. Colored from palette roles, never interactive.
9. **Copy** per `references/copy-voice.md`, with made-up sample data (no real names, phone
   numbers or account numbers).

### Minimal example (web)

```html
<link rel="stylesheet" href="tokens.css"><link rel="stylesheet" href="components.css">
<!-- default palette, follows OS light/dark; icons/sprite.svg pasted once in <body> -->
<main style="padding: 12px var(--ds-space-lg) 112px; display:flex; flex-direction:column; gap: var(--ds-space-md)">
  <section class="ds-card">
    <div class="ds-field">
      <label class="ds-field__label" for="title">Title</label>
      <input class="ds-input" id="title" placeholder="What needs doing?">
    </div>
    <div class="ds-field">
      <label class="ds-field__label" for="list">List</label>
      <input class="ds-input" id="list" value="Home">
    </div>
  </section>
  <span class="ds-figure">12 / 18 done</span>
  <div style="display:flex; gap: var(--ds-space-md)">
    <button class="ds-btn ds-btn--secondary">Cancel</button>
    <button class="ds-btn ds-btn--primary"><svg class="ds-icon"><use href="#ds-icon-save"/></svg>
      <span class="ds-btn__label">Save</span></button>
  </div>
</main>
```

(All classes come from `components.css`; see `components/README.md`.)

## Key values at a glance

| | |
|---|---|
| Font | Bricolage Grotesque 400-800 (noir-gold palette: Playfair Display 700 for display) |
| Type scale | micro 10, caption 11, label 12, body 14, bodyLarge 15, title 17, heading 20, display 26, hero 32 |
| Space | xxs 2, xs 4, label 6, sm 8, md 12, inset 14, lg 16, xl 20, xxl 24, xxxl 32; page bottom 112 |
| Radius | 3, 6, 10, 12, lg 16, card 20, xl 24, sheet 28, round 999 |
| Sizes | control 48, icon button 42, search 46, list row = content + 32 (74 with a 42 icon tile), tab bar 64, headers 64 / 60, sheet header 58, calendar day 44 |
| Opacity and motion | pressed 0.82, dimmed (unchosen beside a chosen, not earned, locked) 0.6; on a colored surface the text color at 20% marks the chosen, 7% a quiet cell; a view switch 250ms, a label fold 280ms |
| Shadows | card 0 4 16 @7%, raised 0 8 24 @10%, floating 0 14 36 @16% of the palette's shadow color (x1.6 in dark) |
| Slate light | bg `#F8FAFC`, surface `#FFFFFF`, text `#0F172A`, accent `#0F766E` |
| Slate dark | bg `#0B1120`, surface `#111827`, text `#F8FAFC`, accent `#2DD4BF` |
| Icons | Line icons on a 24 grid, round caps and joins, stroke 1.8; 18 in buttons, 20 in icon buttons, 21 in tabs |

## Do and don't

- Do use `surfaceSoft` for input backgrounds and `surface` for cards; the canvas is
  `background`.
- Do tint icon tiles with a solid mix of the color over the surface (12%, 20% in dark), not
  transparency.
- Do keep a trailing figure on one line in rows; let the title wrap.
- Don't use pure black shadows in light mode (dark mode uses black), or more than one accent.
  The only gradient is the feature card; ordinary surfaces are flat. Nothing list-like goes on
  the gradient, except the month calendar of its calendar mode, its days solid.
- Don't uppercase anything but short caption labels (11, or 10 in the feature card's mini stats).
- Don't put a field label right under the control above it (keep the 12 gap), and don't give
  fixed heights to anything holding text (calendar days, 44, are the one exception: their text
  shrinks to fit).
- Don't invent new sizes: if a value is missing, take the nearest token.
- Don't copy another product's content, icons or motifs into a new one; only the style travels.

## Pre-done checklist

- [ ] Every color, size, radius and gap comes from a token (no stray hex or px).
- [ ] Light **and** dark checked; text readable on every surface, the feature card and tints.
- [ ] Checked at **360px** wide: nothing clipped, no horizontal scroll, 16 side padding.
- [ ] Forms: label 6 above control, 12 between fields, 16 between cards, Cancel + primary footer.
- [ ] Key figures tabular and on one line; sign and color only where there is a direction.
- [ ] Buttons pill-shaped, 48 min height; one primary action per area.
- [ ] Longest language and enlarged system text both fit; labels wrap rather than shrink.
- [ ] Decoration is domain-appropriate, behind solid surfaces, clear of text; motion stops
      with reduced motion.
- [ ] Copy is sentence case, plain and calm; sample data is made up.
- [ ] Shared pieces look the same everywhere (same card, row, field and button specs).
- [ ] Every pressed control dims to 0.82; helpers beside labels are 22 and keep the label line
      16 high; Back closes the top sheet first.
- [ ] Tight text boxes keep room for diacritics (`tokens.md`, "Room for marks").
- [ ] Hidden values hide totals only; selection shows in one spot per row; a long list's
      header block hides on scroll and comes back near the top.

## Source

Values are taken from the reference implementation, the IOMoney app (`src/theme/base.ts`,
`src/theme/themes/*`, `src/shared/ui/*`). `scripts/gen-tokens.js` regenerates the tokens from
it and renames its domain-specific roles to the generic ones used here.
