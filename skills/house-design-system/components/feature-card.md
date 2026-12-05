# Feature card

**Group:** Display · [All components](README.md)

The one gradient surface: the headline figure of a main screen, with a filter chip, two sub-figures and a footnote.

## When to use

- Top of a main screen, once: the number the user opens the app for.

## When not to use

- More than one per screen.
- Content that is not a summary.

## Anatomy

- Surface: radius `xl` 24, `shadow.raised`, min height 210, padding 20, gap 12, gradient `heroStart` → `heroEnd` (top-left to bottom-right)
- Decoration (optional) along the right or bottom edge at the hero decor opacity
- Filter chip: min 32, frosted `heroFrosted`, icon 15 + 13 bold `onHero` + chevron 14
- Label 13 semiBold `onHeroMuted`
- Headline figure 32, max 84% width, one line
- Two sub-figure chips (gap 8, max 88%): radius `lg`, frosted, padding 12; UPPERCASE caption + figure 15
- Footnote 12 medium `onHeroMuted`

## Variants

| Variant | Description |
|---|---|
| plain figure | `onHero`. |
| directional figure | `onHeroPositive` / `onHeroNegative` with a sign. |

## Sizes

| Size | Spec |
|---|---|
| default | min height 210 |

## States

| State | Look and behaviour |
|---|---|
| default | As described. |
| pressed | Chips: opacity 0.82; tapping the figure may open details. |
| focus | Web: ring in `onHero` at 40% (house default). |
| disabled | Not applicable. |
| loading | Figure replaced by a Spinner in `onHero` (house default). |
| error | Not applicable. |
| selected | Not applicable. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `label` | `string` | — |  |
| `value` | `string` | — | Formatted figure |
| `tone` | `'plain' \| 'positive' \| 'negative'` | 'plain' |  |
| `filter` | `{ icon, label, onPress }` | — |  |
| `stats` | `{ icon, label, value, tone? }[2]` | — |  |
| `footnote` | `string` | — |  |
| `decor` | `ReactNode` | — |  |

## Tokens

`heroStart`, `heroEnd`, `onHero`, `onHeroMuted`, `heroFrosted`, `onHeroPositive`, `onHeroNegative`, `radius.xl`, `shadow.raised`, `text.hero`

## Accessibility

- Read as one summary: label, figure, then the two stats; decoration hidden from assistive tech.

## Do and don't

- **Do:** Shrink the figure to fit one line, then switch to a compact form.
- **Don't:** Put body text or lists on the gradient.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<section class="ds-feature">
  <svg class="ds-feature__decor" viewBox="0 0 328 230" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.2"><circle cx="318" cy="236" r="40"/><circle cx="318" cy="236" r="72"/><circle cx="318" cy="236" r="104"/><circle cx="318" cy="236" r="136"/></g><circle cx="282" cy="34" r="10" fill="currentColor" opacity=".5"/></svg>
  <button class="ds-feature__chip"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-calendar"/></svg>This week<svg class="ds-icon ds-icon--14" aria-hidden="true"><use href="#ds-icon-chevron-down"/></svg></button>
  <div class="ds-feature__label">Tasks done</div>
  <div class="ds-figure ds-feature__value">12 / 18</div>
  <div class="ds-feature__stats">
    <div class="ds-feature__stat"><div class="ds-feature__stat-head"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check-circle"/></svg><span class="ds-feature__stat-label">Today</span></div><div class="ds-figure ds-feature__stat-value ds-feature__value--positive">+5</div></div>
    <div class="ds-feature__stat"><div class="ds-feature__stat-head"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-pulse"/></svg><span class="ds-feature__stat-label">Focus</span></div><div class="ds-figure ds-feature__stat-value">6h 40m</div></div>
  </div>
  <div class="ds-feature__foot">Updated 5 min ago</div>
</section>
```

## React Native

```tsx
<FeatureCard label="Tasks done" value="12 / 18" filter={{ icon: "calendar", label: "This week", onPress: pickPeriod }}
  stats={[{ icon: "check-circle", label: "Today", value: "+5", tone: "positive" }, { icon: "pulse", label: "Focus", value: "6h 40m" }]}
  footnote="Updated 5 min ago" />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Focus and loading looks.

Reference: IOMoney src/features/**/DashboardScreen.tsx (overview card).
