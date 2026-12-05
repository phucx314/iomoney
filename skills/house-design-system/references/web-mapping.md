# Web mapping (React Native <-> CSS)

How to carry the tokens and components to the web or any other stack. The CSS variables are
in `../tokens.css`.

## Setup

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&display=swap" rel="stylesheet">
<!-- noir-gold palette only: &family=Playfair+Display:wght@700 -->
<link rel="stylesheet" href="tokens.css">

<link rel="stylesheet" href="palette-myapp.css">  <!-- from scripts/make-palette.js -->

<html data-palette="myapp">                     <!-- your brand palette, follows OS light/dark -->
<html data-palette="myapp" data-scheme="dark">  <!-- forced dark -->
<html>                                          <!-- no brand yet: default Slate -->
```

```css
body {
  margin: 0;
  background: var(--ds-background);
  color: var(--ds-text);
  font: 400 var(--ds-text-body)/20px var(--ds-font-sans);
  -webkit-font-smoothing: antialiased;
}
```

Your palette comes from `node scripts/make-palette.js <#hex> --name myapp`. `tokens.css` also
carries the reference app's example palettes (`jungle`, `desert`, `christmas`, `lunar-new-year`,
`beach`, `noir-gold`, `cosmos`) for comparison only; do not use them for a new app.

## Variable names

| Token | CSS variable | Example |
|---|---|---|
| `colors.surfaceSoft` | `--ds-surface-soft` | any color role, kebab-case |
| `labelPalette[0..9]` | `--ds-label-1` ... `--ds-label-10` | |
| `decor.backdropOpacity` | `--ds-decor-backdrop-opacity` | also `--ds-decor-hero-opacity` |
| `typography.size.body` | `--ds-text-body` | 14px |
| `typography.letterSpacing.tight` | `--ds-tracking-tight` | -0.4px |
| `space.md` | `--ds-space-md` | 12px |
| `radius.card` | `--ds-radius-card` | 20px (noir-gold 12px) |
| `sizing.control` | `--ds-size-control` | 48px |
| `shadow.card` | `--ds-shadow-card` | `0 4px 16px rgba(...)` per palette and scheme |
| display / figures face | `--ds-font-display` + `--ds-font-display-weight` | Bricolage 800, or Playfair 700 |
| icon stroke | `--ds-icon-stroke` | 1.8 |
| feature-card gradient | `--ds-hero-gradient` | `linear-gradient(to bottom right, heroStart, heroEnd)` |
| tint strengths | `--ds-tint`, `--ds-focus-ring-alpha`, `--ds-focus-fill` | 12% / 24% / 6% light, 20% / 42% / 12% dark |

Derived values in CSS:

| Rule | CSS |
|---|---|
| `space.label` (6), `space.inset` (14) | `var(--ds-space-label)`, `var(--ds-space-inset)`: named in-between steps, never `calc()` |
| Solid soft tint of a color | `color-mix(in srgb, var(--ds-positive) var(--ds-tint), var(--ds-surface))` |
| Focus ring | `color-mix(in srgb, var(--ds-accent) var(--ds-focus-ring-alpha), transparent)` |
| Focused field fill | `color-mix(in srgb, var(--ds-accent) var(--ds-focus-fill), var(--ds-surface-soft))` |

## Property equivalents

| React Native | CSS |
|---|---|
| `paddingHorizontal: 16` | `padding-inline: 16px` |
| `paddingVertical: 12` | `padding-block: 12px` |
| `gap` in a `flexDirection: "row"` | `display: flex; gap` |
| default `View` (column flex) | `display: flex; flex-direction: column` |
| `minHeight` | `min-height` (keep min, not height, for anything with text) |
| `borderRadius: 999` | `border-radius: 999px` |
| `StyleSheet.hairlineWidth` | `1px` (or `0.5px` on 2x screens to match native) |
| `fontVariant: ["tabular-nums", "lining-nums"]` | `font-variant-numeric: tabular-nums lining-nums` |
| `includeFontPadding: false` + `lineHeight` | just `line-height` |
| `numberOfLines={1}` | `white-space: nowrap; overflow: hidden; text-overflow: ellipsis` |
| `numberOfLines={2}` | `display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden` |
| `textTransform: "uppercase"` + `letterSpacing: 0.6` | same, `letter-spacing: 0.6px` |
| `shadowColor/Offset/Opacity/Radius` + `elevation` | `box-shadow: var(--ds-shadow-card)` |
| pressed opacity 0.82 | `:active { opacity: .82 }` |
| disabled opacity 0.45 | `:disabled, [aria-disabled="true"] { opacity: .45 }` |
| `LinearGradient` | `background: var(--ds-hero-gradient)` |
| `BlurView` frosted | `backdrop-filter: blur(20px); background: var(--ds-frosted)` |
| `pointerEvents="none"` | `pointer-events: none` |
| safe-area insets | `env(safe-area-inset-bottom)` |
| `hitSlop={6}` | invisible padding or a `::after` hit area |
| reduce motion | `@media (prefers-reduced-motion: reduce)` |

## Component starters

`components.css` already contains these and every other component (`components/README.md`).
The excerpt below shows how tokens map to a few of them.

```css
.ds-card {
  background: var(--ds-surface);
  border: var(--ds-border-hairline) solid var(--ds-border);
  border-radius: var(--ds-radius-card);
  padding: var(--ds-space-lg);
  display: flex; flex-direction: column; gap: var(--ds-space-md);
  box-shadow: var(--ds-shadow-card);
}
.ds-btn {
  flex: 1; min-height: var(--ds-size-control);
  border-radius: var(--ds-radius-round); border: 0;
  padding: 0 var(--ds-space-lg);
  display: inline-flex; align-items: center; justify-content: center; gap: var(--ds-space-sm);
  font: 700 var(--ds-text-body)/18px var(--ds-font-sans);
}
.ds-btn--primary   { background: var(--ds-accent); color: var(--ds-on-accent); box-shadow: var(--ds-shadow-card); }
.ds-btn--secondary { background: var(--ds-surface); color: var(--ds-text); border: 1px solid var(--ds-border-strong); }
.ds-btn--danger    { background: var(--ds-danger); color: var(--ds-on-signal); }
.ds-btn--ghost     { background: var(--ds-accent-soft); color: var(--ds-accent); }

.ds-field { display: flex; flex-direction: column; gap: var(--ds-space-label); }
.ds-field__label { font: 700 var(--ds-text-label)/16px var(--ds-font-sans); color: var(--ds-subtle); }
.ds-input {
  min-height: var(--ds-size-control); box-sizing: border-box;
  border-radius: var(--ds-radius-lg); border: 1px solid var(--ds-border);
  background: var(--ds-surface-soft); color: var(--ds-text);
  padding: 0 var(--ds-space-inset);
  font: 500 var(--ds-text-body-large) var(--ds-font-sans);
}
.ds-input::placeholder { color: var(--ds-placeholder); }
.ds-input:focus {
  outline: none; border-color: var(--ds-accent);
  background: color-mix(in srgb, var(--ds-accent) var(--ds-focus-fill), var(--ds-surface-soft));
  box-shadow: 0 0 0 var(--ds-focus-ring) color-mix(in srgb, var(--ds-accent) var(--ds-focus-ring-alpha), transparent);
}
.ds-field:focus-within .ds-field__label { color: var(--ds-accent); }

.ds-figure {
  font-family: var(--ds-font-display); font-weight: var(--ds-font-display-weight);
  font-variant-numeric: tabular-nums lining-nums;
  letter-spacing: var(--ds-tracking-tight); white-space: nowrap;
}
.ds-figure--positive { color: var(--ds-positive); }
.ds-figure--negative { color: var(--ds-negative); }
```

The box-shadow focus ring sits 3px outside the field; the reference app draws a separate 3px
border offset 3px, which looks the same.

## Other stacks

- **Tailwind**: map `theme.extend.colors` to the CSS variables (`surface: "var(--ds-surface)"`),
  `spacing` to the space scale, `borderRadius` to the radius scale; keep the `data-palette`
  attributes from `tokens.css`.
- **Flutter / SwiftUI / Compose**: read `tokens.json`; it has the base scales and every
  palette's light and dark roles. Units are dp/pt one to one.
- **React Native**: build the theme object from `tokens.json` and read everything through a
  theme hook; never write a raw value in a component.
