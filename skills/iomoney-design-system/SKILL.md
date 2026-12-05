---
name: iomoney-design-system
description: IOMoney's design system (the personal-finance app's look and feel) - color tokens for every theme in light and dark, type, spacing, radii, shadows, component anatomy, layout, money-amount rules, seasonal art principles and voice, with ready-to-copy tokens.css and tokens.json. Use when building or restyling UI, screens, components or themes that should look like IOMoney, including a new web or mobile app, website, landing page or prototype in its style, or when the user says "IOMoney style", "same look as IOMoney" or "our app's design system".
---

# IOMoney design system

IOMoney is a calm, friendly money app: warm off-white (or deep dark) canvas, solid white cards
with soft tinted shadows, pill-shaped buttons, one rounded grotesque typeface, heavy tabular
numbers for money, green for income and red for expense, and a theme layer of quiet
illustrated art (jungle leaves by default; beach, Tet, Christmas, cosmos... as seasonal themes).

Everything here was taken from the app code (`src/theme/*`, `src/shared/ui/*`,
`src/features/**/screens/*` in the IOMoney repo). Use it for any stack; the web mapping is in
`references/web-mapping.md`.

## Files

| File | Read it when |
|---|---|
| `tokens.css` | Building for the web: copy it in, set `data-theme` (and optionally `data-scheme`) on `<html>` |
| `tokens.json` | Any other stack (RN, Flutter, SwiftUI, Tailwind config): all scales and every theme's palettes |
| `references/tokens.md` | You need a value: type scale, spacing, radii, sizes, shadows, icons, what each color role means |
| `references/theme-colors.md` | You need exact hex values for a theme in light or dark |
| `references/components.md` | Building a button, card, field, chip, segmented control, list row, sheet, empty state, header or tab bar |
| `references/layout-patterns.md` | Laying out a screen or form, showing money, handling large text or long Vietnamese strings |
| `references/theme-and-art.md` | Making a new theme, seasonal art, motion or frosted glass |
| `references/copy-voice.md` | Writing any label, button, error, empty state or hint |
| `references/web-mapping.md` | Translating React Native styles to CSS, or the reverse |
| `scripts/gen-tokens.js` | Refreshing tokens from the IOMoney repo after the app changes |

## Core principles

1. **Semantic tokens only.** Components read roles (`surface`, `accent`, `income`,
   `space.md`, `radius.card`), never raw hex or numbers. A theme is just a new set of values for
   the same roles, in light and dark. Switching theme never moves anything.
2. **One typeface, weight does the work.** Bricolage Grotesque 400-800. Titles and every money
   figure use 800 with tight tracking; labels and buttons 700; body 400-500. Sizes come from one
   scale: 10, 11, 12, 14, 15, 17, 20, 26, 32.
3. **A 4-based spacing scale with a few fixed rhythms**: 16 screen padding and card padding,
   12 between things inside a card, 6 from a field label to its control, 16 between cards in a
   form, 24 above a section header.
4. **Soft and rounded, but not bubbly.** Cards radius 20 with a hairline border and a faint
   shadow tinted by the theme; inputs radius 16; buttons, chips, search and tab bar fully round.
   Controls are 48 high; rows at least 76.
5. **Money is sacred.** Amounts are always signed (`+` income, `-` expense), colored to match
   (`income` / `expense`), set in the numeric style with tabular figures, and never wrap or
   break. When space runs out, shrink to a floor and then switch to a compact form (1.5M).
6. **Solid surfaces over decorative art.** Theme art lives in corners, the header, the hero
   card and empty states, always behind solid or frosted surfaces; it never carries meaning
   and never sits under text.
7. **One accent per theme** for primary actions, focus and active states. A warm highlight
   only for attention marks. Signals (warning, danger, sync, debts) each have a soft tint.
8. **Built for a 360px phone and for both languages.** Every layout fits at 360 in English and
   Vietnamese, with large system text; boxes grow (min-height), labels wrap to two lines, only
   amounts shrink.
9. **Plain, calm copy.** Sentence case, verbs on buttons, errors that say what failed, empty
   states that say what to do next.

## How to apply

1. **Pick the theme and scheme.** Default is `jungle` (Tropical Jungle). `classic` is the
   minimal brand look. Support light and dark from the start: dark is a separate palette, not
   an inversion.
2. **Install tokens.** Web: include `tokens.css` and the Bricolage Grotesque font; use
   `var(--io-*)` everywhere. Other stacks: load `tokens.json` into your theme object with the
   same role names.
3. **Lay out the screen** on the 360 grid (`references/layout-patterns.md`): 16 side padding,
   header (64 main / 60 sub-page), content, 112 bottom padding if a floating tab bar is present.
4. **Build with the component specs** (`references/components.md`); copy their internal
   padding, gaps, heights and states exactly rather than eyeballing.
5. **Forms**: group fields into cards (padding 16, gap 12), label 6 above each control, cards 16
   apart, sticky footer with Cancel + Save.
6. **Money**: `.io-amount` style, signed, colored by direction, one line, tabular figures.
7. **Art** (optional): header art, faint backdrop, hero-card art at the card's right edge,
   small ornament before section titles, a scene in empty states. All from the theme's art
   palette, all `pointer-events: none`.
8. **Copy**: follow `references/copy-voice.md`; use made-up sample data (never real names,
   phone numbers or account numbers).

### Minimal example (web)

```html
<html data-theme="jungle">
<main style="padding: 12px var(--io-space-lg) 112px; display:flex; flex-direction:column; gap: var(--io-space-md)">
  <section class="io-card">
    <div class="io-field">
      <label class="io-field__label" for="note">Note</label>
      <input class="io-input" id="note" placeholder="What was it for?">
    </div>
    <div class="io-field">
      <label class="io-field__label" for="acc">Account</label>
      <input class="io-input" id="acc" value="Cash">
    </div>
  </section>
  <span class="io-amount io-amount--expense">-85,000 VND</span>
  <div style="display:flex; gap: var(--io-space-md)">
    <button class="io-btn io-btn--secondary">Cancel</button>
    <button class="io-btn io-btn--primary">Save</button>
  </div>
</main>
```

(`.io-card`, `.io-field`, `.io-input`, `.io-btn`, `.io-amount` are defined in
`references/web-mapping.md`.)

## Key values at a glance

| | |
|---|---|
| Font | Bricolage Grotesque; luxury theme: Playfair Display 700 for titles and amounts |
| Type scale | micro 10, caption 11, label 12, body 14, bodyLarge 15, title 17, heading 20, display 26, hero 32 |
| Space | 2, 4, 8, 12, 16, 20, 24, 32; page bottom 112 |
| Radius | 3, 6, 10, 12, lg 16, card 20, xl 24, sheet 28, round 999 (classic and luxury are tighter) |
| Sizes | control 48, icon button 42, search 46, row 64 (tx row 76), tab bar 64, headers 64 / 60, sheet header 58 |
| Shadows | card 0 4 16 @7%, raised 0 8 24 @10%, floating 0 14 36 @16% of the theme's shadow color (x1.6 in dark) |
| Jungle light | bg `#F2F5EC`, surface `#FFFFFC`, text `#142A1E`, accent `#1E6B45`, income `#1C7A4A`, expense `#C2364E` |
| Jungle dark | bg `#0B1611`, surface `#122219`, text `#E6F2E8`, accent `#63D394`, income `#63D394`, expense `#FF7D91` |
| Icons | Line icons on a 24 grid, round caps, stroke 1.8 (theme-set); 18 in buttons, 20 in icon buttons, 21 in tabs |

## Do and don't

- Do use `surfaceSoft` for input backgrounds and `surface` for cards; the canvas is
  `background`.
- Do tint icon tiles with a solid mix of the color over the surface (12%, 20% in dark), not
  transparency.
- Do keep the amount on one line in rows; let the title wrap.
- Don't use pure black shadows in light mode (dark mode uses black), or more than one accent
  color. Gradients are for the hero card and its theme swatch only (plus the fade over
  account-card art); ordinary surfaces are flat.
- Don't uppercase anything but short 11px caption labels.
- Don't put a field label right under the control above it (keep the 12 gap), and don't use
  fixed heights on anything holding text.
- Don't invent new sizes: if a value is missing, pick the nearest token.

## Pre-done checklist

- [ ] Every color, size, radius and gap comes from a token (no stray hex or px).
- [ ] Light **and** dark both checked; text readable on every surface, the hero and soft tints.
- [ ] Screen checked at **360px** wide: nothing clipped, no horizontal scroll, 16 side padding.
- [ ] Forms: label 6 above control, 12 between fields, 16 between cards, Cancel + Save footer.
- [ ] Amounts signed, colored by direction, numeric font with tabular figures, one line.
- [ ] Buttons pill-shaped, 48 min height; one primary action per area.
- [ ] Long text: English and Vietnamese both fit; labels wrap rather than shrink; large system
      font does not break the layout.
- [ ] Art is decorative only, behind solid surfaces, clear of text; motion off with
      reduced motion.
- [ ] Copy is sentence case, plain and calm; sample data is made up.
- [ ] Shared pieces look the same everywhere (same card, row, field and button specs).
