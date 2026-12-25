# Month calendar

**Group:** Display · [All components](README.md)

A month as a Monday-first grid: each day shows its number and a compact signed amount, tinted green when it gained and red when it lost, stronger by its rank among the month's days of that sign.

## When to use

- A month at a glance, where the big days should stand out on both sides.
- Jumping to one day: tapping a day opens that day's items with the calendar's filter.

## When not to use

- Picking a date for a field: use Date field.
- Several months, or a scrolling calendar.

## Anatomy

- Grid: straight on the Feature card, no panel, its edges in line with the filter chips (12 in from the card's edge); weekday row and weeks `space.xs` 4 apart
- Month: its own, chosen with the Feature card's month navigator (not the screen's filter); this month at each start. Filter: the Feature card's chosen chip (Net shows both)
- Weekday row: 7 columns, Monday to Sunday, caption 11 bold `onHeroMuted`, `space.xxs` 2 above and below
- Weeks: 4 to 6 rows of 7 cells, `space.xs` 4 between cells and between rows; bare blank cells before the 1st and after the last day
- Day cell: height `size.calendarCell` 44 (about 40 wide at 360), radius `sm` 10 (`md` would nest exactly in the card's `xl` from 12 in; one step smaller keeps a 40 day square, not a pebble); a quiet fill even without data, so the grid reads as days: `onHero` at `fill.quiet` 7% flattened onto the card's middle color, solid, so the card's art never shows through a day. Centered, gap 2: day number `label` 12 bold `onHero`, then the amount. Every day is tappable
- Amount: `micro` 10 bold, lining figures, signed and compact ("+3", "−1.2k"): `onHeroPositive` / `onHeroNegative` by sign, `onHeroMuted` at zero ("0"). A blank line when there is nothing, so every day number sits at the same height. Shrinks to fit (down to 80%), never wraps
- Tone: Net mode by the sign of the day's net (gained green, lost red); a single-measure filter shows only its days, in its color
- Heat: each tone ranked on its own (rankHeat): its days sorted by amount, smallest first, cut into four equal shares (level = ceil(rank ÷ n × 4)); equal amounts share the level of the group's highest rank; a lone day is the strongest. So one huge day does not leave every other day pale
- Tint: the tone color deepened 15% toward `heroStart`, laid at 55 / 70 / 85 / 100% for levels 1 to 4 over the card's frosted tone flattened onto its middle color (the tints keep the colors they had on the old frosted panel; never fainter than 55%: a faint red over a teal or green surface reads grey-brown)
- Hidden values: days keep their number, their figure and their tint: a day is one record, not a total (the totals around the calendar hide)
- Text on a tint: the number and the amount both take `onHero` or `heroStart`, whichever has the higher contrast on that tint (readableOn; 3.4:1 or more in every reference palette)
- Today: 1.5 `onHero` outline inside the cell

## Variants

| Variant | Description |
|---|---|
| on the feature card | No panel, solid days, on-hero roles (the reference app). |
| on a card | `ds-cal--card`: `surfaceSoft` panel, padding 4, radius 14 (the day's 10 + 4), `text` / `muted`, tones `positive` / `negative` deepened toward `text`, quiet fill `text` at 7%; tinted text picked by contrast (the demo uses `onAccent`). |

## Sizes

| Size | Spec |
|---|---|
| cell | 44 high, a seventh of the width |
| grid | about 228 / 276 / 324 high for 4 / 5 / 6 weeks |

## States

| State | Look and behaviour |
|---|---|
| default | As described. |
| pressed | Day: `opacity.pressed` 0.82. |
| focus | Web: 2px outline in the text color, inside the cell. |
| disabled | Not applicable: every day can be opened. |
| loading | Draw the grid at once with blank amounts; fill them when the totals arrive. Never show the previous month's figures on the new month's days. Changing the filter reads nothing again. |
| error | Blank amounts (the grid still works as a date jump). |
| selected | No selected day: today has the outline, and tapping a day opens it. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `month` | `string ('yyyy-mm')` | this month | Its own month |
| `days` | `Record<date, { value, tone, heat }>` | — | Built for the filter: value signed, tone by sign, heat by rank |
| `filter` | `string` | 'all' | What the days show |
| `today` | `string` | the device's date |  |
| `onOpenDay` | `(date, filter) => void` | — | Opens that day with the same filter |
| `formatAmount` | `(n) => string` | compact signed |  |

## Tokens

`heroFrosted`, `heroStart`, `heroEnd`, `onHero`, `onHeroMuted`, `onHeroPositive`, `onHeroNegative`, `radius.sm`, `space.xxs`, `space.xs`, `text.label`, `text.micro`, `text.caption`, `size.calendarCell`, `fill.quiet`, `opacity.pressed`

## Accessibility

- Each day is a button named with its full date and its figures for the filter ("9 Dec: done 4, missed 1"; "9 Dec: missed 1"), not the short amount.
- Color is never the only signal: the amount shows the sign and figure as text.
- Text on a tint is picked by contrast, at least 3:1.

## Do and don't

- **Do:** Keep the amount line even when it is empty, so the day numbers line up.
- **Do:** Start the week on Monday unless the audience's week starts on Sunday.
- **Do:** Read the month only while it is shown.
- **Do:** Rank each tone on its own.
- **Do:** Make every day's fill solid, so decoration behind the card never shows through.
- **Don't:** Use more than four heat levels, or tints fainter than 55%.
- **Don't:** Scale the heat by the month's biggest day: one outlier leaves the rest pale.
- **Don't:** Pick the text color on a tint by eye: compare contrast.
- **Don't:** Wrap or cut the amount: shrink it, then use a shorter form.
- **Don't:** Tie the calendar to the screen's filter: it has its own month and filter.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<section class="ds-feature" style="min-height:0"><div class="ds-cal"><div class="ds-cal__week" aria-hidden="true"><span class="ds-cal__weekday">Mo</span><span class="ds-cal__weekday">Tu</span><span class="ds-cal__weekday">We</span><span class="ds-cal__weekday">Th</span><span class="ds-cal__weekday">Fr</span><span class="ds-cal__weekday">Sa</span><span class="ds-cal__weekday">Su</span></div><div class="ds-cal__week"><span class="ds-cal__blank"></span><button class="ds-cal__day" data-tone="positive" data-heat="3" aria-label="1 Dec: done 5, missed 1"><span class="ds-cal__num">1</span><span class="ds-cal__net ds-cal__net--positive">+4</span></button><button class="ds-cal__day" data-tone="positive" data-heat="4" aria-label="2 Dec: done 7, missed 0"><span class="ds-cal__num">2</span><span class="ds-cal__net ds-cal__net--positive">+7</span></button><button class="ds-cal__day" data-tone="positive" data-heat="1" aria-label="3 Dec: done 4, missed 3"><span class="ds-cal__num">3</span><span class="ds-cal__net ds-cal__net--positive">+1</span></button><button class="ds-cal__day" data-tone="positive" data-heat="3" aria-label="4 Dec: done 6, missed 2"><span class="ds-cal__num">4</span><span class="ds-cal__net ds-cal__net--positive">+4</span></button><button class="ds-cal__day" data-tone="negative" data-heat="4" aria-label="5 Dec: done 2, missed 6"><span class="ds-cal__num">5</span><span class="ds-cal__net ds-cal__net--negative">−4</span></button><button class="ds-cal__day" data-tone="positive" data-heat="2" aria-label="6 Dec: done 3, missed 0"><span class="ds-cal__num">6</span><span class="ds-cal__net ds-cal__net--positive">+3</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" data-tone="positive" data-heat="4" aria-label="7 Dec: done 8, missed 1"><span class="ds-cal__num">7</span><span class="ds-cal__net ds-cal__net--positive">+7</span></button><button class="ds-cal__day" data-tone="positive" data-heat="1" aria-label="8 Dec: done 5, missed 4"><span class="ds-cal__num">8</span><span class="ds-cal__net ds-cal__net--positive">+1</span></button><button class="ds-cal__day is-today" data-tone="positive" data-heat="2" aria-label="9 Dec: done 4, missed 1"><span class="ds-cal__num">9</span><span class="ds-cal__net ds-cal__net--positive">+3</span></button><button class="ds-cal__day" aria-label="10 Dec"><span class="ds-cal__num">10</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="11 Dec"><span class="ds-cal__num">11</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="12 Dec"><span class="ds-cal__num">12</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="13 Dec"><span class="ds-cal__num">13</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" aria-label="14 Dec"><span class="ds-cal__num">14</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="15 Dec"><span class="ds-cal__num">15</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="16 Dec"><span class="ds-cal__num">16</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="17 Dec"><span class="ds-cal__num">17</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="18 Dec"><span class="ds-cal__num">18</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="19 Dec"><span class="ds-cal__num">19</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="20 Dec"><span class="ds-cal__num">20</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" aria-label="21 Dec"><span class="ds-cal__num">21</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="22 Dec"><span class="ds-cal__num">22</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="23 Dec"><span class="ds-cal__num">23</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="24 Dec"><span class="ds-cal__num">24</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="25 Dec"><span class="ds-cal__num">25</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="26 Dec"><span class="ds-cal__num">26</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="27 Dec"><span class="ds-cal__num">27</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" aria-label="28 Dec"><span class="ds-cal__num">28</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="29 Dec"><span class="ds-cal__num">29</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="30 Dec"><span class="ds-cal__num">30</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="31 Dec"><span class="ds-cal__num">31</span><span class="ds-cal__net">&nbsp;</span></button><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span></div></div></section>
<section class="ds-feature" style="min-height:0"><div class="ds-cal"><div class="ds-cal__week" aria-hidden="true"><span class="ds-cal__weekday">Mo</span><span class="ds-cal__weekday">Tu</span><span class="ds-cal__weekday">We</span><span class="ds-cal__weekday">Th</span><span class="ds-cal__weekday">Fr</span><span class="ds-cal__weekday">Sa</span><span class="ds-cal__weekday">Su</span></div><div class="ds-cal__week"><span class="ds-cal__blank"></span><button class="ds-cal__day" data-tone="negative" data-heat="2" aria-label="1 Dec: missed 1"><span class="ds-cal__num">1</span><span class="ds-cal__net ds-cal__net--negative">−1</span></button><button class="ds-cal__day" aria-label="2 Dec"><span class="ds-cal__num">2</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" data-tone="negative" data-heat="3" aria-label="3 Dec: missed 3"><span class="ds-cal__num">3</span><span class="ds-cal__net ds-cal__net--negative">−3</span></button><button class="ds-cal__day" data-tone="negative" data-heat="3" aria-label="4 Dec: missed 2"><span class="ds-cal__num">4</span><span class="ds-cal__net ds-cal__net--negative">−2</span></button><button class="ds-cal__day" data-tone="negative" data-heat="4" aria-label="5 Dec: missed 6"><span class="ds-cal__num">5</span><span class="ds-cal__net ds-cal__net--negative">−6</span></button><button class="ds-cal__day" aria-label="6 Dec"><span class="ds-cal__num">6</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" data-tone="negative" data-heat="2" aria-label="7 Dec: missed 1"><span class="ds-cal__num">7</span><span class="ds-cal__net ds-cal__net--negative">−1</span></button><button class="ds-cal__day" data-tone="negative" data-heat="4" aria-label="8 Dec: missed 4"><span class="ds-cal__num">8</span><span class="ds-cal__net ds-cal__net--negative">−4</span></button><button class="ds-cal__day is-today" data-tone="negative" data-heat="2" aria-label="9 Dec: missed 1"><span class="ds-cal__num">9</span><span class="ds-cal__net ds-cal__net--negative">−1</span></button><button class="ds-cal__day" aria-label="10 Dec"><span class="ds-cal__num">10</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="11 Dec"><span class="ds-cal__num">11</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="12 Dec"><span class="ds-cal__num">12</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="13 Dec"><span class="ds-cal__num">13</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" aria-label="14 Dec"><span class="ds-cal__num">14</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="15 Dec"><span class="ds-cal__num">15</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="16 Dec"><span class="ds-cal__num">16</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="17 Dec"><span class="ds-cal__num">17</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="18 Dec"><span class="ds-cal__num">18</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="19 Dec"><span class="ds-cal__num">19</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="20 Dec"><span class="ds-cal__num">20</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" aria-label="21 Dec"><span class="ds-cal__num">21</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="22 Dec"><span class="ds-cal__num">22</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="23 Dec"><span class="ds-cal__num">23</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="24 Dec"><span class="ds-cal__num">24</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="25 Dec"><span class="ds-cal__num">25</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="26 Dec"><span class="ds-cal__num">26</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="27 Dec"><span class="ds-cal__num">27</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" aria-label="28 Dec"><span class="ds-cal__num">28</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="29 Dec"><span class="ds-cal__num">29</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="30 Dec"><span class="ds-cal__num">30</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="31 Dec"><span class="ds-cal__num">31</span><span class="ds-cal__net">&nbsp;</span></button><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span></div></div></section>
<div class="ds-card"><div class="ds-cal ds-cal--card"><div class="ds-cal__week" aria-hidden="true"><span class="ds-cal__weekday">Mo</span><span class="ds-cal__weekday">Tu</span><span class="ds-cal__weekday">We</span><span class="ds-cal__weekday">Th</span><span class="ds-cal__weekday">Fr</span><span class="ds-cal__weekday">Sa</span><span class="ds-cal__weekday">Su</span></div><div class="ds-cal__week"><span class="ds-cal__blank"></span><button class="ds-cal__day" data-tone="positive" data-heat="3" aria-label="1 Dec: done 5, missed 1"><span class="ds-cal__num">1</span><span class="ds-cal__net ds-cal__net--positive">+4</span></button><button class="ds-cal__day" data-tone="positive" data-heat="4" aria-label="2 Dec: done 7, missed 0"><span class="ds-cal__num">2</span><span class="ds-cal__net ds-cal__net--positive">+7</span></button><button class="ds-cal__day" data-tone="positive" data-heat="1" aria-label="3 Dec: done 4, missed 3"><span class="ds-cal__num">3</span><span class="ds-cal__net ds-cal__net--positive">+1</span></button><button class="ds-cal__day" data-tone="positive" data-heat="3" aria-label="4 Dec: done 6, missed 2"><span class="ds-cal__num">4</span><span class="ds-cal__net ds-cal__net--positive">+4</span></button><button class="ds-cal__day" data-tone="negative" data-heat="4" aria-label="5 Dec: done 2, missed 6"><span class="ds-cal__num">5</span><span class="ds-cal__net ds-cal__net--negative">−4</span></button><button class="ds-cal__day" data-tone="positive" data-heat="2" aria-label="6 Dec: done 3, missed 0"><span class="ds-cal__num">6</span><span class="ds-cal__net ds-cal__net--positive">+3</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" data-tone="positive" data-heat="4" aria-label="7 Dec: done 8, missed 1"><span class="ds-cal__num">7</span><span class="ds-cal__net ds-cal__net--positive">+7</span></button><button class="ds-cal__day" data-tone="positive" data-heat="1" aria-label="8 Dec: done 5, missed 4"><span class="ds-cal__num">8</span><span class="ds-cal__net ds-cal__net--positive">+1</span></button><button class="ds-cal__day is-today" data-tone="positive" data-heat="2" aria-label="9 Dec: done 4, missed 1"><span class="ds-cal__num">9</span><span class="ds-cal__net ds-cal__net--positive">+3</span></button><button class="ds-cal__day" aria-label="10 Dec"><span class="ds-cal__num">10</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="11 Dec"><span class="ds-cal__num">11</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="12 Dec"><span class="ds-cal__num">12</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="13 Dec"><span class="ds-cal__num">13</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" aria-label="14 Dec"><span class="ds-cal__num">14</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="15 Dec"><span class="ds-cal__num">15</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="16 Dec"><span class="ds-cal__num">16</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="17 Dec"><span class="ds-cal__num">17</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="18 Dec"><span class="ds-cal__num">18</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="19 Dec"><span class="ds-cal__num">19</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="20 Dec"><span class="ds-cal__num">20</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" aria-label="21 Dec"><span class="ds-cal__num">21</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="22 Dec"><span class="ds-cal__num">22</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="23 Dec"><span class="ds-cal__num">23</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="24 Dec"><span class="ds-cal__num">24</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="25 Dec"><span class="ds-cal__num">25</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="26 Dec"><span class="ds-cal__num">26</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="27 Dec"><span class="ds-cal__num">27</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" aria-label="28 Dec"><span class="ds-cal__num">28</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="29 Dec"><span class="ds-cal__num">29</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="30 Dec"><span class="ds-cal__num">30</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="31 Dec"><span class="ds-cal__num">31</span><span class="ds-cal__net">&nbsp;</span></button><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span></div></div></div>
```

## React Native

```tsx
<MonthCalendar month={calendarMonth} days={days} filter={calendarFilter} onOpenDay={openDay} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- The card variant.
- Focus outline, loading and error behaviour.

Reference: IOMoney src/features/**/HeroCalendar.tsx (HeroCalendar, HEAT_MIX, TONE_DEPTH, opaqueColor base and quiet, useMonthCalendar), src/domain/monthCalendar.ts (monthGrid, rankHeat, monthCalendar, CalendarFlow), src/theme/color.ts (mixColor, contrastRatio, readableOn), src/shared/ui/common.ts (QUIET_FILL, PRESSED_OPACITY).
