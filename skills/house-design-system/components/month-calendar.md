# Month calendar

**Group:** Display · [All components](README.md)

A month as a Monday-first grid: each day shows its number and a compact signed net, tinted in four heat levels by how much of the watched measure it holds.

## When to use

- A month at a glance, where the heavy days should stand out (the biggest day is always the darkest).
- Jumping to one day: tapping a day opens that day's items.

## When not to use

- Picking a date for a field: use Date field.
- Several months, or a scrolling calendar.
- A measure where more is better: the heat color is the warning tone.

## Anatomy

- Panel: frosted `heroFrosted` inside the Feature card, radius `lg`, padding `space.xs` 4 (bottom `space.label` 6)
- Weekday row: 7 columns, Monday to Sunday, caption 11 bold `onHeroMuted`, `space.xxs` 2 above and below
- Weeks: 4 to 6 rows of 7 cells, `space.xxs` 2 between cells and between rows; blank cells before the 1st and after the last day
- Day cell: height `size.calendarCell` 40 (about 38 wide at 360), radius `xs`; centered, gap 1: day number `label` 12 bold `onHero`, then the net
- Net: `micro` 10 bold, lining figures, signed and compact ("+3", "−1.2k"): `onHeroPositive` / `onHeroNegative` by sign, `onHeroMuted` at zero. A blank line when there is no net, so every day number sits at the same height. Shrinks to fit (down to 70%), never wraps
- Heat: the heat color (`onHeroNegative`) at 16 / 28 / 42 / 58% for levels 1 to 4. Level = ceil(value ÷ the month's biggest value × 4); 0 = no tint
- Strong heat (levels 3 and 4): the net turns `onHero`, since the sign colors fade into the tint
- Today: 1.5 `onHero` outline inside the cell
- Days outside the period: opacity 0.32, not tappable, not counted

## Variants

| Variant | Description |
|---|---|
| on the feature card | Frosted panel and on-hero roles (the reference app). |
| on a card | `ds-cal--card`: `surfaceSoft` panel, `text` / `muted`, sign colors `positive` / `negative`, heat in `negative`. |

## Sizes

| Size | Spec |
|---|---|
| cell | 40 high, a seventh of the width |
| panel | about 200 / 240 / 280 high for 4 / 5 / 6 weeks |

## States

| State | Look and behaviour |
|---|---|
| default | As described. |
| pressed | Day: opacity 0.82. |
| focus | Web: 2px outline in the text color, inside the cell. |
| disabled | Days outside the period: opacity 0.32, not tappable. |
| loading | Draw the grid at once with blank nets; fill them when the totals arrive. |
| error | Blank nets (the grid still works as a date jump). |
| selected | No selected day: today has the outline, and tapping a day opens it. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `month` | `string ('yyyy-mm')` | — | From the period; the calendar never changes it |
| `days` | `Record<date, { net, value }>` | — | value drives the heat |
| `inPeriod` | `(date) => boolean` | () => true | Days outside are dimmed and skipped |
| `today` | `string` | the device's date |  |
| `onOpenDay` | `(date) => void` | — |  |
| `formatNet` | `(n) => string` | compact signed |  |

## Tokens

`heroFrosted`, `onHero`, `onHeroMuted`, `onHeroPositive`, `onHeroNegative`, `radius.lg`, `radius.xs`, `space.xxs`, `space.xs`, `space.label`, `text.label`, `text.micro`, `text.caption`, `size.calendarCell`

## Accessibility

- Each day is a button named with its full date and its figures ("9 Dec: done 4, missed 1"), not the short net.
- Days outside the period are disabled buttons.
- The heat is never the only signal: the net shows the figure as text.

## Do and don't

- **Do:** Count and tint only the days inside the period; dim the rest.
- **Do:** Keep the net line even when it is empty, so the day numbers line up.
- **Do:** Start the week on Monday unless the audience's week starts on Sunday.
- **Don't:** Use more than four heat levels or a second heat color.
- **Don't:** Keep the sign colors on strong heat: they vanish into the tint.
- **Don't:** Wrap or cut the net: shrink it, then use a shorter form.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<section class="ds-feature" style="min-height:0"><div class="ds-cal"><div class="ds-cal__week" aria-hidden="true"><span class="ds-cal__weekday">Mo</span><span class="ds-cal__weekday">Tu</span><span class="ds-cal__weekday">We</span><span class="ds-cal__weekday">Th</span><span class="ds-cal__weekday">Fr</span><span class="ds-cal__weekday">Sa</span><span class="ds-cal__weekday">Su</span></div><div class="ds-cal__week"><span class="ds-cal__blank"></span><button class="ds-cal__day" data-heat="1" aria-label="1 Dec: done 5, missed 1"><span class="ds-cal__num">1</span><span class="ds-cal__net ds-cal__net--positive">+4</span></button><button class="ds-cal__day" aria-label="2 Dec: done 7, missed 0"><span class="ds-cal__num">2</span><span class="ds-cal__net ds-cal__net--positive">+7</span></button><button class="ds-cal__day" data-heat="2" aria-label="3 Dec: done 4, missed 3"><span class="ds-cal__num">3</span><span class="ds-cal__net ds-cal__net--positive">+1</span></button><button class="ds-cal__day" data-heat="2" aria-label="4 Dec: done 6, missed 2"><span class="ds-cal__num">4</span><span class="ds-cal__net ds-cal__net--positive">+4</span></button><button class="ds-cal__day" data-heat="4" aria-label="5 Dec: done 2, missed 6"><span class="ds-cal__num">5</span><span class="ds-cal__net ds-cal__net--negative">−4</span></button><button class="ds-cal__day" aria-label="6 Dec: done 3, missed 0"><span class="ds-cal__num">6</span><span class="ds-cal__net ds-cal__net--positive">+3</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" data-heat="1" aria-label="7 Dec: done 8, missed 1"><span class="ds-cal__num">7</span><span class="ds-cal__net ds-cal__net--positive">+7</span></button><button class="ds-cal__day" data-heat="3" aria-label="8 Dec: done 5, missed 4"><span class="ds-cal__num">8</span><span class="ds-cal__net ds-cal__net--positive">+1</span></button><button class="ds-cal__day is-today" data-heat="1" aria-label="9 Dec: done 4, missed 1"><span class="ds-cal__num">9</span><span class="ds-cal__net ds-cal__net--positive">+3</span></button><button class="ds-cal__day" aria-label="10 Dec"><span class="ds-cal__num">10</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="11 Dec"><span class="ds-cal__num">11</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="12 Dec"><span class="ds-cal__num">12</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="13 Dec"><span class="ds-cal__num">13</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" aria-label="14 Dec"><span class="ds-cal__num">14</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="15 Dec"><span class="ds-cal__num">15</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="16 Dec"><span class="ds-cal__num">16</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="17 Dec"><span class="ds-cal__num">17</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="18 Dec"><span class="ds-cal__num">18</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="19 Dec"><span class="ds-cal__num">19</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="20 Dec"><span class="ds-cal__num">20</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" aria-label="21 Dec"><span class="ds-cal__num">21</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="22 Dec"><span class="ds-cal__num">22</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="23 Dec"><span class="ds-cal__num">23</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="24 Dec"><span class="ds-cal__num">24</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="25 Dec"><span class="ds-cal__num">25</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="26 Dec"><span class="ds-cal__num">26</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="27 Dec"><span class="ds-cal__num">27</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" aria-label="28 Dec"><span class="ds-cal__num">28</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="29 Dec"><span class="ds-cal__num">29</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="30 Dec"><span class="ds-cal__num">30</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="31 Dec"><span class="ds-cal__num">31</span><span class="ds-cal__net">&nbsp;</span></button><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span></div></div></section>
<div class="ds-card"><div class="ds-cal ds-cal--card"><div class="ds-cal__week" aria-hidden="true"><span class="ds-cal__weekday">Mo</span><span class="ds-cal__weekday">Tu</span><span class="ds-cal__weekday">We</span><span class="ds-cal__weekday">Th</span><span class="ds-cal__weekday">Fr</span><span class="ds-cal__weekday">Sa</span><span class="ds-cal__weekday">Su</span></div><div class="ds-cal__week"><span class="ds-cal__blank"></span><button class="ds-cal__day" data-heat="1" aria-label="1 Dec: done 5, missed 1"><span class="ds-cal__num">1</span><span class="ds-cal__net ds-cal__net--positive">+4</span></button><button class="ds-cal__day" aria-label="2 Dec: done 7, missed 0"><span class="ds-cal__num">2</span><span class="ds-cal__net ds-cal__net--positive">+7</span></button><button class="ds-cal__day" data-heat="2" aria-label="3 Dec: done 4, missed 3"><span class="ds-cal__num">3</span><span class="ds-cal__net ds-cal__net--positive">+1</span></button><button class="ds-cal__day" data-heat="2" aria-label="4 Dec: done 6, missed 2"><span class="ds-cal__num">4</span><span class="ds-cal__net ds-cal__net--positive">+4</span></button><button class="ds-cal__day" data-heat="4" aria-label="5 Dec: done 2, missed 6"><span class="ds-cal__num">5</span><span class="ds-cal__net ds-cal__net--negative">−4</span></button><button class="ds-cal__day" aria-label="6 Dec: done 3, missed 0"><span class="ds-cal__num">6</span><span class="ds-cal__net ds-cal__net--positive">+3</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" data-heat="1" aria-label="7 Dec: done 8, missed 1"><span class="ds-cal__num">7</span><span class="ds-cal__net ds-cal__net--positive">+7</span></button><button class="ds-cal__day" data-heat="3" aria-label="8 Dec: done 5, missed 4"><span class="ds-cal__num">8</span><span class="ds-cal__net ds-cal__net--positive">+1</span></button><button class="ds-cal__day is-today" data-heat="1" aria-label="9 Dec: done 4, missed 1"><span class="ds-cal__num">9</span><span class="ds-cal__net ds-cal__net--positive">+3</span></button><button class="ds-cal__day" aria-label="10 Dec"><span class="ds-cal__num">10</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="11 Dec"><span class="ds-cal__num">11</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="12 Dec"><span class="ds-cal__num">12</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="13 Dec"><span class="ds-cal__num">13</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" aria-label="14 Dec"><span class="ds-cal__num">14</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="15 Dec"><span class="ds-cal__num">15</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="16 Dec"><span class="ds-cal__num">16</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="17 Dec"><span class="ds-cal__num">17</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="18 Dec"><span class="ds-cal__num">18</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="19 Dec"><span class="ds-cal__num">19</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="20 Dec"><span class="ds-cal__num">20</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week"><button class="ds-cal__day is-outside" disabled aria-label="21 Dec"><span class="ds-cal__num">21</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day is-outside" disabled aria-label="22 Dec"><span class="ds-cal__num">22</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day is-outside" disabled aria-label="23 Dec"><span class="ds-cal__num">23</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day is-outside" disabled aria-label="24 Dec"><span class="ds-cal__num">24</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day is-outside" disabled aria-label="25 Dec"><span class="ds-cal__num">25</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day is-outside" disabled aria-label="26 Dec"><span class="ds-cal__num">26</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day is-outside" disabled aria-label="27 Dec"><span class="ds-cal__num">27</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week"><button class="ds-cal__day is-outside" disabled aria-label="28 Dec"><span class="ds-cal__num">28</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day is-outside" disabled aria-label="29 Dec"><span class="ds-cal__num">29</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day is-outside" disabled aria-label="30 Dec"><span class="ds-cal__num">30</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day is-outside" disabled aria-label="31 Dec"><span class="ds-cal__num">31</span><span class="ds-cal__net">&nbsp;</span></button><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span></div></div></div>
```

## React Native

```tsx
<MonthCalendar month="2026-12" days={days} inPeriod={(d) => inRange(d, period)} onOpenDay={openDay} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- The card variant.
- Pressed opacity 0.82 (the app uses 0.6).
- The `size.calendarCell` token (the app hard-codes 40) and `space.label` for the bottom padding (the app writes `space.xs + 2`).
- Focus outline, loading and error behaviour.

Reference: IOMoney src/features/**/HeroCalendar.tsx, src/domain/monthCalendar.ts (monthGrid, heatLevel, monthCalendar, dayInPeriod).
