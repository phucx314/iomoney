# Themes and seasonal art (principles)

Sources: `src/theme/types.ts` (ThemeDefinition, ThemeArtwork, ArtPalette), `src/theme/registry.ts`,
`src/theme/art/*`, `src/theme/ambience/*`, `src/theme/mascot.tsx`, `src/shared/ui/frosted.tsx`.

## What a theme is

A theme is **data plus a small set of art pieces**, never a different layout:

1. The same 67 semantic color roles, for light **and** dark (`theme-colors.md`).
2. A 10-color category palette per scheme.
3. An art palette (leaf, flower, stem, pot, ground... plus `backdropOpacity` and `heroOpacity`)
   that the drawings read, so art follows light/dark automatically.
4. Optional shape and type overrides (radius scale, display font, letter spacing, icon stroke and
   flourish). Most themes keep the base scales.
5. Seven art slots (below) and a mascot outfit.

Spacing, sizing, component anatomy and copy are shared by all themes. Switching theme must never
move anything on screen.

The themes: Tropical Jungle (default), Classic Slate (the original brand look: slate and teal,
quiet geometry, no flourish), Desert Dunes, Christmas Eve, Tet 2027, Summer Beach, Noir & Gold,
Cosmic Voyage. A new theme file is picked up automatically and listed in Settings by `order`.

## Color rules a theme must keep

- **Money colors stay readable and distinct**: income is green-ish, expense is red-ish in every
  theme, including the seasonal ones. When the theme's own hue is red (Tet), the action color
  moves to gold so it never competes with the red of negative amounts.
- The accent is the one action color: primary buttons, focus, active segment, active tab, add
  button. Highlight (warm) is only for attention marks like the notification badge.
- Dark mode is its own palette, not an inverted one: lighter, softer accent (for example jungle
  `#1E6B45` -> `#63D394`) with dark `onAccent` text; signal colors get lighter too.
- Soft variants (`incomeSoft`, `accentSoft`...) are opaque colors, so the backdrop art never
  shows through a tinted surface.
- Every text/background pair used in components (`text` on `surface`, `onAccent` on `accent`,
  `onHero` on the hero gradient, signal on its soft tint) should read at a glance; check
  contrast when you add a theme.
- Luxury shows how far a theme may go: narrow palette, crisper corners (card 12), a serif for
  titles and amounts (with lining figures forced), thinner icon strokes. It still uses the same
  components and spacing.

## Art slots

| Slot | Where | Principle |
|---|---|---|
| HeaderArt | Behind the main app header | Hangs into the top-right corner; never under the greeting text |
| PageHeaderArt | Behind sub-page headers | Lighter than HeaderArt, in a corner |
| BackdropArt | Full screen, behind everything | Faint (`backdropOpacity`), mostly at edges; content reads over it |
| HeroArt | On the overview gradient card | Clustered at the right/bottom edge so the amount on the left stays clear; `heroOpacity` |
| EmptyArt | Empty states (120px) | A small scene that changes with context (ledger, debts, notes...) |
| SectionOrnament | Before every section title (20px) | Sprig, shell, star: tiny and quiet |
| Avatar | Default profile badge | Round badge built from the theme's motif |

Plus the category-icon **flourish**: a ~7-unit leaf, shell, diamond or sparkle drawn on the
category glyph in `art.leafLight`.

Principles for all art:

- Art is decoration only: no information, no tap targets, `pointer-events: none`.
- Draw it as vector shapes colored from the theme's palettes, never hard-coded colors, so light
  and dark come for free.
- Keep it in corners and edges; text and amounts must never sit on busy art.
- Surfaces over art are solid (cards, rows, sheets), so art never lowers text contrast.
- Classic shows the minimum: a few soft circles and rings. Seasonal themes add motifs (leaves and
  hibiscus; dunes and cactus; pine and snow; mai/dao blossoms, lanterns and red envelopes; palms
  and shells; marble and art deco; planets and stars).

## Motion

- Off by default; the user turns "Theme animations" on.
- Only the art's own small loose pieces move (snowflakes fall, petals drop, gulls glide, stars
  twinkle). The big drawing never moves, and nothing new appears: the still frame is exactly
  the drawing.
- Stop when the system asks for reduced motion and when the app is in the background.
- On the web: `@media (prefers-reduced-motion: reduce)` turns it off; run with CSS transforms
  and opacity only.

## Frosted glass

Floating chrome (tab bar, header icon buttons, hero chips) uses a blur tinted with `frosted`
(`heroFrosted` on the hero). Keep live blur to one or two surfaces per screen. When blur is off
or unsupported, paint the **solid** color the tint would show over the surface. Modals blur the
app behind them and dim it with `blurBackdrop`; without blur they use `overlay`.

## Mascot

Coine: a green coin with a gold rim, black eyes, a small gold smile and a crown. It dresses up per
theme (hat or prop) but its brand colors never change. Use it for onboarding, empty states and
avatars, never inside data.
