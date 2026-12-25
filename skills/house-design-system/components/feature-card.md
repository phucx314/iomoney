# Feature card

**Group:** Display · [All components](README.md)

The one gradient surface: the headline figure of a main screen with a filter chip, two sub-figures and a footnote; or, in calendar mode, a month of its own with three filter chips over a month calendar.

## When to use

- Top of a main screen, once: the number the user opens the app for.
- Calendar mode: when the days of a month matter as much as the total.

## When not to use

- More than one per screen.
- Content that is not a summary.

## Anatomy

- Surface: radius `xl` 24, `shadow.raised`, min height 210, padding 20, gap 12, gradient `heroStart` → `heroEnd` (top-left to bottom-right)
- Decoration (optional) along the right or bottom edge at the hero decor opacity
- Top row: one line, gap `space.label` 6. Numbers mode: filter chip (+ reset chip when filtered). Calendar mode: month navigator. Then the view switch, pushed to the end. The switch and the reset chip keep their size; the chip gives way (short label, then an ellipsis)
- Filter chip (numbers mode): min 32, padding 0 × `space.sm` 8, gap `space.xs` 4, frosted `heroFrosted`, icon 15 + 13 bold `onHero` + chevron 14. Its label is short: a month ("Dec 2026"), whole months ("Nov – Dec"), or dates without the current year ("01/11 – 09/12"); the filter sheet keeps the full dates. Reset chip: 32 round, frosted, icon 15
- Month navigator (calendar mode): one frosted chip, min 32, round: ‹ arrow, short month label ("Dec 2026") 13 bold `onHero` centered (min width 64), › arrow. The arrows take the chip's ends, 44 × 32 with chevron 16 `onHero`, and reach 48 × 48 with their slop (8 up and down, 4 outward; never inward, toward the label). The label does nothing, so a missed tap on an arrow is harmless
- This month button (calendar mode): in the top row right after the month navigator (6 + 8 = 14 apart), only when another month is shown: 32 round, frosted, icon only (`calendar-today` 16 `onHero`), named "This month". Its slop is 6 up and down and 12 outward (away from the arrows), none toward the navigator, so it is 44 tall and never overlaps the next arrow's slop. It zooms in and out over 160ms
- View switch: two segments "Totals | Calendar" on a frosted track, radius `round`, padding 2, pushed to the end of the row. Words: each segment shows its word only (12 bold), 28 high, as wide as the word + 16. Folded: each segment is a 28 circle with its icon only (`chart-bar`, `calendar` 15), so the switch is 60 wide. The other segment `onHeroMuted`, the selected one `onHero` on `onHero` at `fill.selected` 20%. 44 tall to tap: 8 of slop up and down, plus 8 outward at the two ends
- Folding: the words show when the switch appears, each time the screen is shown again and after every switch; 3 s later each segment's width runs to 28 over `motion.foldMs` 280 (ease-out cubic) while the word fades out and the icon fades in over it. It folds toward the right end of the row, so the chips beside it do not move. While the This month button is out the switch stays folded, with no words phase (the row has no room for both)
- Numbers mode: label 13 semiBold `onHeroMuted`; headline figure 32, max 84% width, one line; two sub-figure chips (gap 8, max 88%): radius `lg`, frosted, padding 12, UPPERCASE caption + figure 15
- Calendar mode block: 12 (`space.md`) from the card's edge instead of 20, for wider days; gap 12. Three filter chips (gap 8) with the shown month's totals: radius `md` (24 − 12, nested in the card's `xl`), frosted, padding `space.label` 6 × `space.sm` 8, gap 1; caption `micro` 10 bold UPPERCASE `onHeroMuted`; figure `body` 14 in the sign color, one line. Then a Month calendar straight on the card (no panel), its edges in line with the chips
- Filter chips: one is always chosen (Net by default): `onHero` at `fill.selected` 20% over the frost; the others at `opacity.dimmed` 0.6. Tap a chip to show only that on the calendar, tap the chosen one again to go back to Net; long press opens the list on that month and filter
- Footnote 12 medium `onHeroMuted`, both modes: the count for what is shown ("18 items in this period" / "18 items in this month")
- Switching views: the card's height runs from the old to the new content's height over `motion.switchMs` 250, ease-out cubic, then lets go ("auto") so later content changes are not cut off; the new content fades in a fifth of the duration late. The gradient and art fill the card at any height. Not on the first render, not with reduced motion
- Hidden values (optional, from the App header's eye button): the totals (headline, sub-figures, the three filter chips) show as "••••••" in `onHero`, without sign, sign color or compact form; counts and dates stay; each line keeps its height. The calendar's days keep their own figures and tint (one day is a record, not a total). The buttons that would explain or reveal a total (a "?" beside it, an "i" on a sub-figure, its long press) are left out, and a breakdown sheet that is open closes

## Variants

| Variant | Description |
|---|---|
| numbers mode | Filter chip, headline figure and two sub-figures (the default). |
| calendar mode | Month navigator, three filter chips and a Month calendar for a month and a filter of its own. The screen's filter is hidden, not changed. |
| plain figure | `onHero`. |
| directional figure | `onHeroPositive` / `onHeroNegative` with a sign. |

## Sizes

| Size | Spec |
|---|---|
| numbers | min height 210 |
| calendar | about 420 at 360 wide (top row, filter chips, a 5-week month of 44 days, footnote); about 470 for a 6-week month |

## States

| State | Look and behaviour |
|---|---|
| default | As described. |
| pressed | Chips, arrows, segments and the This month button: `opacity.pressed` 0.82. A dimmed filter chip multiplies both (0.6 × 0.82): it gets dimmer, never lights up. Tapping the figure may open details. |
| focus | Web: ring in `onHero` at 40% (house default). |
| disabled | Not applicable: the This month button is left out on this month. |
| loading | Figure replaced by a Spinner in `onHero` (house default); in calendar mode the grid shows with empty amounts, and the previous month's figures are not shown while the next one loads. |
| error | Not applicable. |
| selected | View switch and filter chips: `onHero` at `fill.selected` 20%; the view switch also turns the text `onHero`, the other filter chips are dimmed. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `mode` | `'numbers' \| 'calendar'` | 'numbers' | Remembered as a setting |
| `onModeChange` | `(mode) => void` | — | Without it there is no view switch |
| `label` | `string` | — |  |
| `value` | `string` | — | Formatted figure |
| `tone` | `'plain' \| 'positive' \| 'negative'` | 'plain' |  |
| `filter` | `{ icon, label, onPress, onReset? }` | — | Numbers mode; label in its short form |
| `stats` | `{ icon, label, value, tone? }[2]` | — | Numbers mode |
| `month` | `string ('yyyy-mm')` | this month | Calendar mode; back to this month on each start |
| `onMonthChange` | `(month) => void` | — | Arrows and the This month button |
| `miniStats` | `{ key, label, value, tone? }[3]` | — | Calendar mode: the shown month's totals |
| `calendarFilter` | `string` | the first chip's key | Calendar mode: the chosen chip (its own, like the month) |
| `onCalendarFilterChange` | `(key) => void` | — | Tap: that key, or the first again when tapping the chosen one |
| `onOpenMonth` | `(key, month) => void` | — | Long press on a chip |
| `calendar` | `MonthCalendar props` | — | Calendar mode |
| `footnote` | `string` | — |  |
| `masked` | `boolean` | false | Hidden values |
| `decor` | `ReactNode` | — |  |

## Tokens

`heroStart`, `heroEnd`, `onHero`, `onHeroMuted`, `heroFrosted`, `onHeroPositive`, `onHeroNegative`, `radius.xl`, `radius.lg`, `radius.md`, `radius.round`, `space.label`, `space.sm`, `space.xs`, `space.md`, `text.micro`, `shadow.raised`, `text.hero`, `opacity.pressed`, `opacity.dimmed`, `fill.selected`, `motion.switchMs`, `motion.foldMs`

## Accessibility

- Read as one summary: label, figure, then the stats; decoration hidden from assistive tech.
- View switch: two buttons named "Show totals" / "Show month calendar" (folded or not), the current one marked selected; the visible label is hidden from assistive tech.
- Month navigator: "Previous month", "Next month"; the month label is plain text. "This month" is a button of its own.
- Filter chips: buttons marked selected, with the hint "Long press to open this month in the list".
- No fade, height or fold animation with reduced motion: changes happen at once.

## Do and don't

- **Do:** Shrink the figure to fit one line, then switch to a compact form.
- **Do:** Remember the mode. Switching it changes only what the card shows: the filter is hidden in calendar mode, never reset.
- **Do:** Give the calendar its own month and filter, starting on this month each time the app starts; its chips and footnote count that month.
- **Do:** Keep the top row on one line with short labels; let the chip give way, never the switch.
- **Do:** Nest radii: an inner block's radius is the outer radius minus its inset (24 − 12 = 12; 12 − 4 ≈ 6).
- **Don't:** Put body text or lists on the gradient. The only exception is the Month calendar in calendar mode, its days solid.
- **Don't:** Use three stat chips in numbers mode: three is for calendar mode only, where they are smaller.
- **Don't:** Show the filter chip and the month navigator together: one period control at a time.
- **Don't:** Show the switch as bare icons from the start: it says both modes in words when it appears and after each switch, and only then folds (the one exception: while the This month button is out).
- **Don't:** Make the month label a button, or let the This month button's slop reach toward the arrows: a missed tap must never jump months.
- **Don't:** Light up a dimmed chip when pressed: press dims further.
- **Don't:** Animate the first render or anything beyond the fade, the height and the fold.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-stack">
<section class="ds-feature">
  <svg class="ds-feature__decor" viewBox="0 0 328 230" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.2"><circle cx="318" cy="236" r="40"/><circle cx="318" cy="236" r="72"/><circle cx="318" cy="236" r="104"/><circle cx="318" cy="236" r="136"/></g><circle cx="236" cy="96" r="8" fill="currentColor" opacity=".5"/></svg>
  <div class="ds-feature__top"><button class="ds-feature__chip"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-calendar"/></svg><span>This week</span><svg class="ds-icon ds-icon--14" aria-hidden="true"><use href="#ds-icon-chevron-down"/></svg></button><div class="ds-feature__switch"><button class="ds-feature__segment" aria-pressed="true" aria-label="Show totals"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-chart-bar"/></svg><span class="ds-feature__segment-label" aria-hidden="true">Totals</span></button><button class="ds-feature__segment" aria-pressed="false" aria-label="Show month calendar"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-calendar"/></svg><span class="ds-feature__segment-label" aria-hidden="true">Calendar</span></button></div></div>
  <div class="ds-feature__label">Tasks done</div>
  <div class="ds-figure ds-feature__value">12 / 18</div>
  <div class="ds-feature__stats">
    <div class="ds-feature__stat"><div class="ds-feature__stat-head"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-check-circle"/></svg><span class="ds-feature__stat-label">Today</span></div><div class="ds-figure ds-feature__stat-value ds-feature__value--positive">+5</div></div>
    <div class="ds-feature__stat"><div class="ds-feature__stat-head"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-pulse"/></svg><span class="ds-feature__stat-label">Focus</span></div><div class="ds-figure ds-feature__stat-value">6h 40m</div></div>
  </div>
  <div class="ds-feature__foot">18 tasks in this period</div>
</section>
<section class="ds-feature">
  <div class="ds-feature__top"><div class="ds-feature__month"><button class="ds-feature__month-arrow" aria-label="Previous month"><svg class="ds-icon ds-icon--16" aria-hidden="true"><use href="#ds-icon-chevron-left"/></svg></button><span class="ds-feature__month-label">Nov 2026</span><button class="ds-feature__month-arrow" aria-label="Next month"><svg class="ds-icon ds-icon--16" aria-hidden="true"><use href="#ds-icon-chevron-right"/></svg></button></div><button class="ds-feature__today" aria-label="This month"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-calendar-today"/></svg></button><div class="ds-feature__switch is-folded"><button class="ds-feature__segment" aria-pressed="false" aria-label="Show totals"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-chart-bar"/></svg><span class="ds-feature__segment-label" aria-hidden="true">Totals</span></button><button class="ds-feature__segment" aria-pressed="true" aria-label="Show month calendar"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-calendar"/></svg><span class="ds-feature__segment-label" aria-hidden="true">Calendar</span></button></div></div>
  <div class="ds-feature__calendar">
    <div class="ds-feature__minis"><button class="ds-feature__mini" aria-pressed="true" aria-description="Long press to open this month in the list"><span class="ds-feature__mini-label">Net</span><span class="ds-figure ds-feature__mini-value ds-feature__value--positive">+26</span></button><button class="ds-feature__mini" aria-pressed="false" aria-description="Long press to open this month in the list"><span class="ds-feature__mini-label">Done</span><span class="ds-figure ds-feature__mini-value ds-feature__value--positive">+44</span></button><button class="ds-feature__mini" aria-pressed="false" aria-description="Long press to open this month in the list"><span class="ds-feature__mini-label">Missed</span><span class="ds-figure ds-feature__mini-value ds-feature__value--negative">−18</span></button></div>
    <div class="ds-cal"><div class="ds-cal__week" aria-hidden="true"><span class="ds-cal__weekday">Mo</span><span class="ds-cal__weekday">Tu</span><span class="ds-cal__weekday">We</span><span class="ds-cal__weekday">Th</span><span class="ds-cal__weekday">Fr</span><span class="ds-cal__weekday">Sa</span><span class="ds-cal__weekday">Su</span></div><div class="ds-cal__week"><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span><button class="ds-cal__day" data-tone="positive" data-heat="3" aria-label="1 Nov: done 5, missed 1"><span class="ds-cal__num">1</span><span class="ds-cal__net ds-cal__net--positive">+4</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" data-tone="positive" data-heat="4" aria-label="2 Nov: done 7, missed 0"><span class="ds-cal__num">2</span><span class="ds-cal__net ds-cal__net--positive">+7</span></button><button class="ds-cal__day" data-tone="positive" data-heat="1" aria-label="3 Nov: done 4, missed 3"><span class="ds-cal__num">3</span><span class="ds-cal__net ds-cal__net--positive">+1</span></button><button class="ds-cal__day" data-tone="positive" data-heat="3" aria-label="4 Nov: done 6, missed 2"><span class="ds-cal__num">4</span><span class="ds-cal__net ds-cal__net--positive">+4</span></button><button class="ds-cal__day" data-tone="negative" data-heat="4" aria-label="5 Nov: done 2, missed 6"><span class="ds-cal__num">5</span><span class="ds-cal__net ds-cal__net--negative">−4</span></button><button class="ds-cal__day" data-tone="positive" data-heat="2" aria-label="6 Nov: done 3, missed 0"><span class="ds-cal__num">6</span><span class="ds-cal__net ds-cal__net--positive">+3</span></button><button class="ds-cal__day" data-tone="positive" data-heat="4" aria-label="7 Nov: done 8, missed 1"><span class="ds-cal__num">7</span><span class="ds-cal__net ds-cal__net--positive">+7</span></button><button class="ds-cal__day" data-tone="positive" data-heat="1" aria-label="8 Nov: done 5, missed 4"><span class="ds-cal__num">8</span><span class="ds-cal__net ds-cal__net--positive">+1</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" data-tone="positive" data-heat="2" aria-label="9 Nov: done 4, missed 1"><span class="ds-cal__num">9</span><span class="ds-cal__net ds-cal__net--positive">+3</span></button><button class="ds-cal__day" aria-label="10 Nov"><span class="ds-cal__num">10</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="11 Nov"><span class="ds-cal__num">11</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="12 Nov"><span class="ds-cal__num">12</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="13 Nov"><span class="ds-cal__num">13</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="14 Nov"><span class="ds-cal__num">14</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="15 Nov"><span class="ds-cal__num">15</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" aria-label="16 Nov"><span class="ds-cal__num">16</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="17 Nov"><span class="ds-cal__num">17</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="18 Nov"><span class="ds-cal__num">18</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="19 Nov"><span class="ds-cal__num">19</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="20 Nov"><span class="ds-cal__num">20</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="21 Nov"><span class="ds-cal__num">21</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="22 Nov"><span class="ds-cal__num">22</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" aria-label="23 Nov"><span class="ds-cal__num">23</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="24 Nov"><span class="ds-cal__num">24</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="25 Nov"><span class="ds-cal__num">25</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="26 Nov"><span class="ds-cal__num">26</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="27 Nov"><span class="ds-cal__num">27</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="28 Nov"><span class="ds-cal__num">28</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day" aria-label="29 Nov"><span class="ds-cal__num">29</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week"><button class="ds-cal__day" aria-label="30 Nov"><span class="ds-cal__num">30</span><span class="ds-cal__net">&nbsp;</span></button><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span></div></div>
  </div>
  <div class="ds-feature__foot">62 tasks in this month</div>
</section>
<section class="ds-feature" style="min-height:0">
  <div class="ds-feature__top"><button class="ds-feature__chip"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-calendar"/></svg><span>01/11 – 09/12</span><svg class="ds-icon ds-icon--14" aria-hidden="true"><use href="#ds-icon-chevron-down"/></svg></button><button class="ds-feature__reset" aria-label="Reset period"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-filter-reset"/></svg></button><div class="ds-feature__switch is-folded"><button class="ds-feature__segment" aria-pressed="true" aria-label="Show totals"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-chart-bar"/></svg><span class="ds-feature__segment-label" aria-hidden="true">Totals</span></button><button class="ds-feature__segment" aria-pressed="false" aria-label="Show month calendar"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-calendar"/></svg><span class="ds-feature__segment-label" aria-hidden="true">Calendar</span></button></div></div>
  <div class="ds-feature__foot">A range: short dates, one line; the chip gives way, never the switch (folded here, as it rests after 3 s).</div>
</section>
</div>
```

## React Native

```tsx
<FeatureCard mode={mode} onModeChange={setMode} filter={{ icon: "calendar", label: "This week", onPress: pickPeriod }}
  label="Tasks done" value="12 / 18" stats={stats}
  month={calendarMonth} onMonthChange={setCalendarMonth}
  miniStats={[{ key: "all", label: "Net", value: "+26", tone: "positive" }, { key: "done", label: "Done", value: "+44", tone: "positive" }, { key: "missed", label: "Missed", value: "−18", tone: "negative" }]}
  calendarFilter={calendarFilter} onCalendarFilterChange={setCalendarFilter} onOpenMonth={openMonth}
  calendar={{ days, onOpenDay }} footnote={mode === "calendar" ? "62 tasks in this month" : "18 tasks in this period"} masked={valuesHidden} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Focus and loading looks.

Reference: IOMoney src/features/**/DashboardScreen.tsx (hero, heroTop, periodChip, monthChip, monthArrow + PREV_SLOP / NEXT_SLOP, todayButton + TODAY_SLOP / TODAY_POP_MS, calendarBlock, miniFlows / miniChip, heroHeight, switchHeroMode), src/features/**/HeroModeSwitch.tsx (LABEL_HOLD_MS, LABEL_MS, DOT, FoldingSegment, iconsOnly), src/features/**/HeroCalendar.tsx (useMonthCalendar), src/domain/monthCalendar.ts (DashboardHeroMode, CalendarFlow, shiftMonth), src/shared/format.ts (periodChipLabel), src/shared/ui/common.ts (PRESSED_OPACITY, DIMMED_OPACITY, SELECTED_FILL, SWITCH_DURATION_MS).
