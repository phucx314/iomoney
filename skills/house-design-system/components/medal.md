# Medal

**Group:** Display · [All components](README.md)

An earned achievement: a round medal in a fixed bronze, silver or gold, holding the glyph of what was achieved, with its tier and how it was earned under it.

## When to use

- Achievements with tiers (bronze for the first time, silver at 3, gold at 5).
- A grid of every medal, earned or not, so the next one is in view.

## When not to use

- Counts or statuses: use Badge or Pill.
- Ranking people against each other.

## Anatomy

- Medal: 48 circle, 2px ring in the metal, filled with the metal over `surface` at 19.2% (32% dark), the achievement's glyph 22 in the metal
- Metals (fixed, the same in every palette; only light/dark changes them): bronze `#834A20` / `#F6C59E`, silver `#535E6B` / `#CBD3DD`, gold `#725400` / `#F2CB55`. Each reads 4.5:1 or more on surfaces and on its own tint
- Tile: three per row (flex 1, gap 8), `surfaceSoft`, radius `lg`, padding 12 vertical, gap 4, centered
- Under the medal: tier name 12 bold `text`, then a caption 11 medium `muted`, centered ("Earned", "3 completions")
- Group header (optional): "Done 2 times · 1 more for silver", or "· every medal earned"

## Variants

| Variant | Description |
|---|---|
| earned | As above. |
| not earned | `surfaceSunken` fill, no ring, `lock` 22 in `subtle`; medal and tier name at `opacity.dimmed` 0.6, the caption at full strength so the way to earn it stays readable. |
| large | 88 circle, 3px ring, `award` 44: the celebration sheet. |

## Sizes

| Size | Spec |
|---|---|
| tile | 48 |
| large | 88 |

## States

| State | Look and behaviour |
|---|---|
| default | Earned or not earned. |
| pressed | Tiles are not buttons. |
| focus | Not applicable. |
| disabled | The not-earned look. |
| loading | Not applicable. |
| error | Not applicable. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `tier` | `'bronze' \| 'silver' \| 'gold'` | — |  |
| `icon` | `IconName` | — | What was achieved |
| `earned` | `boolean` | false |  |
| `caption` | `string` | — |  |
| `size` | `48 \| 88` | 48 |  |

## Tokens

`surfaceSoft`, `surfaceSunken`, `surface`, `subtle`, `muted`, `text`, `opacity.dimmed`, `radius.lg`, `metal colors (fixed)`

## Accessibility

- One name per tile: "Reading · Silver: earned" / "Reading · Gold: not earned yet".
- The metal is decoration: the tier is always written.

## Do and don't

- **Do:** Use the metal for anything that names a tier (a hint icon, a celebration line), so it reads as the same medal.
- **Do:** Keep the glyph of the achievement inside the medal; the tier is the color, not another icon.
- **Do:** Never take a medal back once earned.
- **Don't:** Take the metals from the palette: they are fixed so gold always looks like gold.
- **Don't:** Dim the caption: it says how to earn the medal.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-medal-grid">
  <div class="ds-medal-tile" style="--ds-metal:var(--ds-metal-bronze)"><span class="ds-medal"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-book"/></svg></span><span class="ds-medal-tile__tier">Bronze</span><span class="ds-medal-tile__caption">Earned</span></div>
  <div class="ds-medal-tile" style="--ds-metal:var(--ds-metal-silver)"><span class="ds-medal"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-book"/></svg></span><span class="ds-medal-tile__tier">Silver</span><span class="ds-medal-tile__caption">Earned</span></div>
  <div class="ds-medal-tile is-locked" style="--ds-metal:var(--ds-metal-gold)"><span class="ds-medal"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-lock"/></svg></span><span class="ds-medal-tile__tier">Gold</span><span class="ds-medal-tile__caption">5 completions</span></div>
</div>
<div style="display:flex;justify-content:center;margin-top:16px"><span class="ds-medal ds-medal--large" style="--ds-metal:var(--ds-metal-silver)"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-award"/></svg></span></div>
```

## React Native

```tsx
<MedalTile tier="silver" icon="book" earned caption={t("Earned")} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- The web variables `--ds-metal-bronze/silver/gold` (the app keeps the metals in one table in code).

Reference: IOMoney src/features/**/BadgesScreen.tsx (medal tiles), src/features/**/challengeText.ts (TIER_COLORS, tierColor), src/features/**/RewardCelebration.tsx (large medal), src/domain/rewards.ts (tiers 1 / 3 / 5), src/theme/color.ts (softTint).
