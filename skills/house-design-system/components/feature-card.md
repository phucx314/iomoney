# Feature card

**Group:** Display · [All components](README.md)

The one gradient surface: the headline figure of a main screen with a filter chip, two sub-figures and a footnote; or, in calendar mode, three mini stats over a month calendar.

## When to use

- Top of a main screen, once: the number the user opens the app for.
- Calendar mode: when the days of the period matter as much as its total.

## When not to use

- More than one per screen.
- Content that is not a summary.

## Anatomy

- Surface: radius `xl` 24, `shadow.raised`, min height 210, padding 20, gap 12, gradient `heroStart` → `heroEnd` (top-left to bottom-right)
- Decoration (optional) along the right or bottom edge at the hero decor opacity
- Top row (gap 8): filter chip, then the mode button pushed to the end
- Filter chip: min 32, frosted `heroFrosted`, icon 15 + 13 bold `onHero` + chevron 14. The only period control, in both modes
- Mode button (optional): 32 round, frosted, icon 15 `onHero`, 44 to tap. It shows the other mode's icon (`grid` for the calendar, `calculator` for the numbers)
- Numbers mode: label 13 semiBold `onHeroMuted`; headline figure 32, max 84% width, one line; two sub-figure chips (gap 8, max 88%): radius `lg`, frosted, padding 12, UPPERCASE caption + figure 15
- Calendar mode: three mini stats (gap 8): radius `md`, frosted, padding `space.label` 6 × `space.sm` 8, gap 1; caption `micro` 10 bold UPPERCASE `onHeroMuted`; figure `body` 14 in the sign color, one line. Then a Month calendar on its frosted panel
- Footnote 12 medium `onHeroMuted` (numbers mode)

## Variants

| Variant | Description |
|---|---|
| numbers mode | Headline figure and two sub-figures (the default). |
| calendar mode | Three mini stats and a Month calendar. The headline figure is not shown; its value is the first mini stat. |
| plain figure | `onHero`. |
| directional figure | `onHeroPositive` / `onHeroNegative` with a sign. |

## Sizes

| Size | Spec |
|---|---|
| numbers | min height 210 |
| calendar | about 380 at 360 wide (top row, mini stats, a 5-week month) |

## States

| State | Look and behaviour |
|---|---|
| default | As described. |
| pressed | Chips, mini stats and the mode button: opacity 0.82; tapping the figure may open details. |
| focus | Web: ring in `onHero` at 40% (house default). |
| disabled | Not applicable. |
| loading | Figure replaced by a Spinner in `onHero` (house default); in calendar mode the grid shows with empty nets until the totals arrive. |
| error | Not applicable. |
| selected | The mode button has no on state: it shows the icon of the mode it switches to, and its name says so. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `mode` | `'numbers' \| 'calendar'` | 'numbers' | Remembered as a setting |
| `onModeChange` | `(mode) => void` | — | Without it there is no mode button |
| `label` | `string` | — |  |
| `value` | `string` | — | Formatted figure |
| `tone` | `'plain' \| 'positive' \| 'negative'` | 'plain' |  |
| `filter` | `{ icon, label, onPress }` | — |  |
| `stats` | `{ icon, label, value, tone? }[2]` | — | Numbers mode |
| `miniStats` | `{ label, value, tone?, onPress }[3]` | — | Calendar mode |
| `calendar` | `MonthCalendar props` | — | Calendar mode |
| `footnote` | `string` | — |  |
| `decor` | `ReactNode` | — |  |

## Tokens

`heroStart`, `heroEnd`, `onHero`, `onHeroMuted`, `heroFrosted`, `onHeroPositive`, `onHeroNegative`, `radius.xl`, `radius.lg`, `radius.md`, `space.label`, `text.micro`, `shadow.raised`, `text.hero`

## Accessibility

- Read as one summary: label, figure, then the stats; decoration hidden from assistive tech.
- Mode button: a button named after what it shows next ("Show month calendar" / "Show totals").

## Do and don't

- **Do:** Shrink the figure to fit one line, then switch to a compact form.
- **Do:** Remember the mode. Switching it changes only what the card shows, never the filter.
- **Do:** In calendar mode, keep the three mini stats tappable like the sub-figures they replace.
- **Don't:** Put body text or lists on the gradient. The only exception is the Month calendar in calendar mode, on its frosted panel.
- **Don't:** Use three stat chips in numbers mode: three is for calendar mode only, where they are smaller.
- **Don't:** Give the calendar its own month arrows or period picker: the filter chip is the only period control.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-stack">
<section class="ds-feature">
  <svg class="ds-feature__decor" viewBox="0 0 328 230" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.2"><circle cx="318" cy="236" r="40"/><circle cx="318" cy="236" r="72"/><circle cx="318" cy="236" r="104"/><circle cx="318" cy="236" r="136"/></g><circle cx="236" cy="96" r="8" fill="currentColor" opacity=".5"/></svg>
  <div class="ds-feature__top"><button class="ds-feature__chip"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-calendar"/></svg>This week<svg class="ds-icon ds-icon--14" aria-hidden="true"><use href="#ds-icon-chevron-down"/></svg></button><button class="ds-feature__mode" aria-label="Show month calendar"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-grid"/></svg></button></div>
  <div class="ds-feature__label">Tasks done</div>
  <div class="ds-figure ds-feature__value">12 / 18</div>
  <div class="ds-feature__stats">
    <div class="ds-feature__stat"><div class="ds-feature__stat-head"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check-circle"/></svg><span class="ds-feature__stat-label">Today</span></div><div class="ds-figure ds-feature__stat-value ds-feature__value--positive">+5</div></div>
    <div class="ds-feature__stat"><div class="ds-feature__stat-head"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-pulse"/></svg><span class="ds-feature__stat-label">Focus</span></div><div class="ds-figure ds-feature__stat-value">6h 40m</div></div>
  </div>
  <div class="ds-feature__foot">Updated 5 min ago</div>
</section>
<section class="ds-feature">
  <div class="ds-feature__top"><button class="ds-feature__chip"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-calendar"/></svg>December 2026<svg class="ds-icon ds-icon--14" aria-hidden="true"><use href="#ds-icon-chevron-down"/></svg></button><button class="ds-feature__mode" aria-label="Show totals"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-calculator"/></svg></button></div>
  <div class="ds-feature__minis">
    <button class="ds-feature__mini"><span class="ds-feature__mini-label">Net</span><span class="ds-figure ds-feature__mini-value ds-feature__value--positive">+26</span></button>
    <button class="ds-feature__mini"><span class="ds-feature__mini-label">Done</span><span class="ds-figure ds-feature__mini-value ds-feature__value--positive">+44</span></button>
    <button class="ds-feature__mini"><span class="ds-feature__mini-label">Missed</span><span class="ds-figure ds-feature__mini-value ds-feature__value--negative">−18</span></button>
  </div>
  <div class="ds-cal"><div class="ds-cal__week" aria-hidden="true"><span class="ds-cal__weekday">Mo</span><span class="ds-cal__weekday">Tu</span><span class="ds-cal__weekday">We</span><span class="ds-cal__weekday">Th</span><span class="ds-cal__weekday">Fr</span><span class="ds-cal__weekday">Sa</span><span class="ds-cal__weekday">Su</span></div><div class="ds-cal__week"><span class="ds-cal__blank"></span><button class="ds-cal__day" data-heat="1" aria-label="1 Dec: done 5, missed 1"><span class="ds-cal__num">1</span><span class="ds-cal__net ds-cal__net--positive">+4</span></button><button class="ds-cal__day" aria-label="2 Dec: done 7, missed 0"><span class="ds-cal__num">2</span><span class="ds-cal__net ds-cal__net--positive">+7</span></button><button class="ds-cal__day" data-heat="2" aria-label="3 Dec: done 4, missed 3"><span class="ds-cal__num">3</span><span class="ds-cal__net ds-cal__net--positive">+1</span></button><button class="ds-cal__day" data-heat="2" aria-label="4 Dec: done 6, missed 2"><span class="ds-cal__num">4</span><span class="ds-cal__net ds-cal__net--positive">+4</span></button><button class="ds-cal__day" data-heat="4" aria-label="5 Dec: done 2, missed 6"><span class="ds-cal__num">5</span><span class="ds-cal__net ds-cal__net--negative">−4</span></button><button class="ds-cal__day" aria-label="6 Dec: done 3, missed 0"><span class="ds-cal__num">6</span><span class="ds-cal__net ds-cal__net--positive">+3</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" data-heat="1" aria-label="7 Dec: done 8, missed 1"><span class="ds-cal__num">7</span><span class="ds-cal__net ds-cal__net--positive">+7</span></button><button class="ds-cal__day" data-heat="3" aria-label="8 Dec: done 5, missed 4"><span class="ds-cal__num">8</span><span class="ds-cal__net ds-cal__net--positive">+1</span></button><button class="ds-cal__day is-today" data-heat="1" aria-label="9 Dec: done 4, missed 1"><span class="ds-cal__num">9</span><span class="ds-cal__net ds-cal__net--positive">+3</span></button><button class="ds-cal__day" aria-label="10 Dec"><span class="ds-cal__num">10</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="11 Dec"><span class="ds-cal__num">11</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="12 Dec"><span class="ds-cal__num">12</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="13 Dec"><span class="ds-cal__num">13</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" aria-label="14 Dec"><span class="ds-cal__num">14</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="15 Dec"><span class="ds-cal__num">15</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="16 Dec"><span class="ds-cal__num">16</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="17 Dec"><span class="ds-cal__num">17</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="18 Dec"><span class="ds-cal__num">18</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="19 Dec"><span class="ds-cal__num">19</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="20 Dec"><span class="ds-cal__num">20</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" aria-label="21 Dec"><span class="ds-cal__num">21</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="22 Dec"><span class="ds-cal__num">22</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="23 Dec"><span class="ds-cal__num">23</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="24 Dec"><span class="ds-cal__num">24</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="25 Dec"><span class="ds-cal__num">25</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="26 Dec"><span class="ds-cal__num">26</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="27 Dec"><span class="ds-cal__num">27</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" aria-label="28 Dec"><span class="ds-cal__num">28</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="29 Dec"><span class="ds-cal__num">29</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="30 Dec"><span class="ds-cal__num">30</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="31 Dec"><span class="ds-cal__num">31</span><span class="ds-cal__net">&nbsp;</span></button><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span></div></div>
</section>
</div>
```

## React Native

```tsx
<FeatureCard mode={mode} onModeChange={setMode} filter={{ icon: "calendar", label: "December 2026", onPress: pickPeriod }}
  label="Tasks done" value="12 / 18" stats={stats}
  miniStats={[{ label: "Net", value: "+26", tone: "positive", onPress: openNet }, { label: "Done", value: "+44", tone: "positive", onPress: openDone }, { label: "Missed", value: "−18", tone: "negative", onPress: openMissed }]}
  calendar={{ month: "2026-12", days, inPeriod, onOpenDay }} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Focus and loading looks.
- The 44 tap area of the mode button (the app gives its 32 button a 6 hit slop, which comes to the same).

Reference: IOMoney src/features/**/DashboardScreen.tsx (hero, heroTop, miniFlows / miniChip), src/domain/monthCalendar.ts (DashboardHeroMode).
