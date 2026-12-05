# Frosted surface and scrim

**Group:** Overlays · [All components](README.md)

Glass for floating chrome (tab bar, header buttons, feature-card chips) and the scrims behind overlays.

## When to use

- Floating elements over scrolling content or decoration.

## When not to use

- Cards, rows and sheets: they stay solid.
- More than one or two live blurs on a screen.

## Anatomy

- Frosted: blur behind + `frosted` tint (`heroFrosted` on the feature card)
- Fallback (blur off or unsupported): the solid color the tint shows over `surface`
- Scrim: `overlay` behind sheets, `confirmOverlay` behind dialogs; with blur: the app blurred and dimmed by `blurBackdrop`

## Variants

| Variant | Description |
|---|---|
| frosted |  |
| scrim |  |
| scrim blurred |  |

## Sizes

| Size | Spec |
|---|---|
| — |  |

## States

| State | Look and behaviour |
|---|---|
| default | Blurred. |
| pressed | Not applicable. |
| focus | Not applicable. |
| disabled | Blur off: solid fallback. |
| loading | Not applicable. |
| error | Not applicable. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `tint` | `string` | colors.frosted |  |
| `intensity` | `number` | 40 | Blur strength |
| `live` | `boolean` | false | Real-time blur (keep to 1-2) |

## Tokens

`frosted`, `heroFrosted`, `floatingBorder`, `overlay`, `confirmOverlay`, `blurBackdrop`

## Accessibility

- Text on glass must meet contrast against the solid fallback too.

## Do and don't

- **Do:** Offer a setting to turn blur off on slow devices.
- **Don't:** Put body text on glass.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div style="position:relative;height:150px;border-radius:20px;overflow:hidden;background:var(--ds-hero-gradient)">
  <div style="position:absolute;inset:0;display:grid;place-items:center;gap:8px">
    <div class="ds-frosted" style="padding:14px 18px;border-radius:999px;border:1px solid var(--ds-floating-border);font-weight:700">Frosted pill</div>
  </div>
</div>
```

## React Native

```tsx
<FrostedView live tint={theme.colors.frosted} style={styles.tabPill}>…</FrostedView>
```

Reference: IOMoney src/shared/ui/frosted.tsx (FrostedView, FrostedFill, useModalBackdrop).
