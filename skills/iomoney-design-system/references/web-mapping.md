# Web mapping (React Native <-> CSS)

How to carry IOMoney's tokens and components to the web or any other stack. The CSS variables
are in `../tokens.css` (generated from the app code by `scripts/gen-tokens.js`).

## Setup

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&display=swap" rel="stylesheet">
<!-- luxury theme only: &family=Playfair+Display:wght@700 -->
<link rel="stylesheet" href="tokens.css">

<html data-theme="jungle">            <!-- follows the OS light/dark -->
<html data-theme="classic" data-scheme="dark">   <!-- forced dark -->
```

```css
body {
  margin: 0;
  background: var(--io-background);
  color: var(--io-text);
  font: 400 var(--io-text-body)/20px var(--io-font-sans);
  -webkit-font-smoothing: antialiased;
}
```

Theme ids: `jungle` (default), `classic`, `desert`, `christmas`, `tet2027`, `beach`, `luxury`,
`cosmos`.

## Variable names

| RN token | CSS variable | Example |
|---|---|---|
| `colors.surfaceSoft` | `--io-surface-soft` | any color role, kebab-case |
| `categoryPalette[0..9]` | `--io-category-1` ... `--io-category-10` | |
| `art.leafLight` | `--io-art-leaf-light` | art palette, plus `--io-art-backdrop-opacity` |
| `typography.size.body` | `--io-text-body` | 14px |
| `typography.letterSpacing.tight` | `--io-tracking-tight` | -0.4px |
| `space.md` | `--io-space-md` | 12px |
| `radius.card` | `--io-radius-card` | 20px (theme-specific in classic, luxury) |
| `sizing.control` | `--io-size-control` | 48px |
| `shadow.card` | `--io-shadow-card` | `0 4px 16px rgba(...)` per theme and scheme |
| `fontFamily.display` / `numeric` | `--io-font-display` + `--io-font-display-weight` | Bricolage 800, or Playfair 700 |
| `icon.strokeWidth` | `--io-icon-stroke` | 1.8 |
| hero gradient | `--io-hero-gradient` | `linear-gradient(to bottom right, heroStart, heroEnd)` |

Derived values the code computes, in CSS:

| Code | CSS |
|---|---|
| `space.xs + 2` | `calc(var(--io-space-xs) + 2px)` |
| `softTint(color)` (12% light / 20% dark over surface) | `color-mix(in srgb, var(--io-income) var(--io-tint), var(--io-surface))` |
| focus ring, accent at 24% (42% dark) | `color-mix(in srgb, var(--io-accent) var(--io-focus-ring-alpha), transparent)` |
| focused field, accent mixed 6% (12% dark) | `color-mix(in srgb, var(--io-accent) var(--io-focus-fill), var(--io-surface-soft))` |

## Property equivalents

| React Native | CSS |
|---|---|
| `paddingHorizontal: 16` | `padding-inline: 16px` |
| `paddingVertical: 12` | `padding-block: 12px` |
| `gap` in a `flexDirection: "row"` | `display: flex; gap` |
| default `View` (column flex) | `display: flex; flex-direction: column` |
| `minHeight` | `min-height` (keep min, not height, for text-bearing boxes) |
| `borderRadius: 999` | `border-radius: 999px` |
| `StyleSheet.hairlineWidth` | `1px` (or `0.5px` on 2x screens to match native) |
| `fontVariant: ["tabular-nums", "lining-nums"]` | `font-variant-numeric: tabular-nums lining-nums` |
| `includeFontPadding: false` + `lineHeight` | just `line-height` |
| `numberOfLines={1}` | `white-space: nowrap; overflow: hidden; text-overflow: ellipsis` |
| `numberOfLines={2}` | `display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden` |
| `textTransform: "uppercase"` + `letterSpacing: 0.6` | same, `letter-spacing: 0.6px` |
| `shadowColor/Offset/Opacity/Radius` + `elevation` | `box-shadow: var(--io-shadow-card)` |
| `Pressable` pressed opacity 0.82 | `:active { opacity: .82 }` |
| `opacity: 0.45` disabled | `:disabled, [aria-disabled="true"] { opacity: .45 }` |
| `LinearGradient` hero | `background: var(--io-hero-gradient)` |
| `BlurView` frosted | `backdrop-filter: blur(20px); background: var(--io-frosted)` |
| `pointerEvents="none"` art | `pointer-events: none` |
| safe-area insets | `env(safe-area-inset-bottom)` |
| `hitSlop={6}` | invisible padding or a `::after` hit area |
| reduce motion | `@media (prefers-reduced-motion: reduce)` |

## Component starters

```css
.io-card {
  background: var(--io-surface);
  border: var(--io-border-hairline) solid var(--io-border);
  border-radius: var(--io-radius-card);
  padding: var(--io-space-lg);
  display: flex; flex-direction: column; gap: var(--io-space-md);
  box-shadow: var(--io-shadow-card);
}
.io-btn {
  flex: 1; min-height: var(--io-size-control);
  border-radius: var(--io-radius-round); border: 0;
  padding: 0 var(--io-space-lg);
  display: inline-flex; align-items: center; justify-content: center; gap: var(--io-space-sm);
  font: 700 var(--io-text-body)/18px var(--io-font-sans);
}
.io-btn--primary   { background: var(--io-accent); color: var(--io-on-accent); box-shadow: var(--io-shadow-card); }
.io-btn--secondary { background: var(--io-surface); color: var(--io-text); border: 1px solid var(--io-border-strong); }
.io-btn--danger    { background: var(--io-danger); color: var(--io-on-signal); }
.io-btn--ghost     { background: var(--io-accent-soft); color: var(--io-accent); }

.io-field { display: flex; flex-direction: column; gap: calc(var(--io-space-xs) + 2px); }
.io-field__label { font: 700 var(--io-text-label)/16px var(--io-font-sans); color: var(--io-subtle); }
.io-input {
  min-height: var(--io-size-control); box-sizing: border-box;
  border-radius: var(--io-radius-lg); border: 1px solid var(--io-border);
  background: var(--io-surface-soft); color: var(--io-text);
  padding: 0 calc(var(--io-space-md) + 2px);
  font: 500 var(--io-text-body-large) var(--io-font-sans);
}
.io-input::placeholder { color: var(--io-placeholder); }
.io-input:focus {
  outline: none; border-color: var(--io-accent);
  background: color-mix(in srgb, var(--io-accent) var(--io-focus-fill), var(--io-surface-soft));
  box-shadow: 0 0 0 var(--io-focus-ring) color-mix(in srgb, var(--io-accent) var(--io-focus-ring-alpha), transparent);
}
.io-field:focus-within .io-field__label { color: var(--io-accent); }

.io-amount {
  font-family: var(--io-font-display); font-weight: var(--io-font-display-weight);
  font-variant-numeric: tabular-nums lining-nums;
  letter-spacing: var(--io-tracking-tight); white-space: nowrap;
}
.io-amount--income  { color: var(--io-income); }
.io-amount--expense { color: var(--io-expense); }
```

The box-shadow focus ring sits 3px outside the field like the app's ring; the app's ring is a
separate 3px border offset 3px, which looks the same.

## Other stacks

- **Tailwind**: map `theme.extend.colors` to the CSS variables (`surface: "var(--io-surface)"`),
  `spacing` to the space scale, `borderRadius` to the radius scale; keep the data-theme
  attributes from `tokens.css`.
- **Flutter / SwiftUI / Compose**: read `tokens.json`; it has the same base scales and every
  theme's light and dark palettes. Units are dp/pt one to one.
- **React Native**: copy the `ThemeColors` shape from `tokens.json` and read everything through
  a theme hook; never write a raw value in a component.
