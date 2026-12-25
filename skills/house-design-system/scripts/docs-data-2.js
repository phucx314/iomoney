// Component specs, part 2: Display and Navigation.
const I = (n, s, extra = "") => `<svg class="ds-icon${s ? ` ds-icon--${s}` : ""}${extra}" aria-hidden="true"><use href="#ds-icon-${n}"/></svg>`;

const ROWS = `<div class="ds-card ds-card--list">
  <div class="ds-row ds-row--action" role="button" tabindex="0">
    <span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-1)">${I("sprout")}<span class="ds-icon-tile__badge" style="background:var(--ds-positive)">${I("check")}</span></span>
    <span class="ds-row__body"><span class="ds-row__title">Water the plants</span><span class="ds-row__meta"><span>Home</span><i class="ds-row__dot"></i><span>Done 08:10</span></span></span>
    <span class="ds-row__trail"><span class="ds-pill ds-pill--positive">Done</span></span>
  </div>
  <div class="ds-row ds-row--action" role="button" tabindex="0">
    <span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-4)">${I("document")}</span>
    <span class="ds-row__body"><span class="ds-row__title">Draft the brief for the design review</span><span class="ds-row__meta"><span>Work</span><i class="ds-row__dot"></i><span>Due 14:00</span></span>
      <span class="ds-tag-row"><span class="ds-tag">${I("repeat")}Weekly</span></span></span>
    <span class="ds-row__trail"><span class="ds-figure">45 min</span>${I("star-filled", 14, "\" style=\"color:var(--ds-warning)")}</span>
  </div>
  <div class="ds-row ds-row--action" role="button" tabindex="0">
    <span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-2)">${I("basket")}<span class="ds-icon-tile__badge" style="background:var(--ds-negative)">${I("alert")}</span></span>
    <span class="ds-row__body"><span class="ds-row__title">Buy groceries</span><span class="ds-row__meta"><span>Errands</span><i class="ds-row__dot"></i><span>Yesterday</span></span></span>
    <span class="ds-row__trail"><span class="ds-pill ds-pill--negative">Overdue</span></span>
  </div>
  <div class="ds-row ds-row--action" role="button" tabindex="0">
    <span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-5)">${I("suitcase")}</span>
    <span class="ds-row__body"><span class="ds-row__title">Plan the weekend trip</span><span class="ds-row__subtitle">Book the train, pack the tent and check the weather for Saturday morning</span></span>
    <span class="ds-row__trail"><span class="ds-pill ds-pill--tertiary">Shared</span></span>
  </div>
</div>`;

// A month calendar demo (December 2026, Monday first): [done, missed] per day.
const CAL_DATA = { 1: [5, 1], 2: [7, 0], 3: [4, 3], 4: [6, 2], 5: [2, 6], 6: [3, 0], 7: [8, 1], 8: [5, 4], 9: [4, 1] };
// Heat by rank (rankHeat): sorted smallest first and cut into 4 equal shares; equal amounts share
// the level of the group's highest rank; a single day is the strongest.
const rankHeat = (amounts) => {
  const sorted = [...amounts].sort((a, b) => a - b);
  const top = new Map();
  sorted.forEach((a, i) => top.set(a, i + 1));
  return amounts.map((a) => Math.min(4, Math.max(1, Math.ceil((top.get(a) / amounts.length) * 4))));
};
// flow: "all" (net, green when it gained, red when it lost), "done" or "missed" (only that, in its color).
// month: its short name; lead: blank cells before the 1st (Monday first); length: days in it.
const CAL = ({ card = false, today = 9, flow = "all", month = "Dec", lead = 1, length = 31 } = {}) => {
  const days = {};
  for (const [d, [done, missed]] of Object.entries(CAL_DATA)) {
    if (flow === "done" && !done) continue;
    if (flow === "missed" && !missed) continue;
    const value = flow === "done" ? done : flow === "missed" ? -missed : done - missed;
    days[d] = { done, missed, value, tone: value > 0 ? "positive" : value < 0 ? "negative" : "", heat: 0 };
  }
  for (const tone of ["positive", "negative"]) {
    const ranked = Object.values(days).filter((x) => x.tone === tone);
    rankHeat(ranked.map((x) => Math.abs(x.value))).forEach((h, i) => (ranked[i].heat = h));
  }
  const cells = [...Array(lead).fill(null), ...Array.from({ length }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const day = (d) => {
    if (!d) return `<span class="ds-cal__blank"></span>`;
    const v = days[d];
    const tone = v && v.tone ? ` ds-cal__net--${v.tone}` : "";
    const text = v ? (v.value > 0 ? `+${v.value}` : v.value < 0 ? `−${-v.value}` : "0") : "&nbsp;";
    const label = v ? (flow === "done" ? `${d} ${month}: done ${v.done}` : flow === "missed" ? `${d} ${month}: missed ${v.missed}` : `${d} ${month}: done ${v.done}, missed ${v.missed}`) : `${d} ${month}`;
    const heat = v && v.tone ? ` data-tone="${v.tone}" data-heat="${v.heat}"` : "";
    return `<button class="ds-cal__day${d === today ? " is-today" : ""}"${heat} aria-label="${label}"><span class="ds-cal__num">${d}</span><span class="ds-cal__net${tone}">${text}</span></button>`;
  };
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(`<div class="ds-cal__week">${cells.slice(i, i + 7).map(day).join("")}</div>`);
  const head = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((w) => `<span class="ds-cal__weekday">${w}</span>`).join("");
  return `<div class="ds-cal${card ? " ds-cal--card" : ""}"><div class="ds-cal__week" aria-hidden="true">${head}</div>${weeks.join("")}</div>`;
};
// The feature card's three filter chips (Net / Done / Missed) for the calendar month; one is chosen.
const MINIS = (flow = "all", pressed = "") => `<div class="ds-feature__minis">${[["all", "Net", "+26", "positive"], ["done", "Done", "+44", "positive"], ["missed", "Missed", "−18", "negative"]].map(([f, label, value, tone]) => `<button class="ds-feature__mini${f === pressed ? " is-pressed" : ""}" aria-pressed="${f === flow}" aria-description="Long press to open this month in the list"><span class="ds-feature__mini-label">${label}</span><span class="ds-figure ds-feature__mini-value ds-feature__value--${tone}">${value}</span></button>`).join("")}</div>`;
// The feature card's view switch (Totals | Calendar): icon + label; `folded` after 3 s.
const SWITCH = (mode, folded = false) => `<div class="ds-feature__switch${folded ? " is-folded" : ""}">${[["numbers", "chart-bar", "Totals", "Show totals"], ["calendar", "calendar", "Calendar", "Show month calendar"]].map(([m, icon, text, name]) => `<button class="ds-feature__segment" aria-pressed="${m === mode}" aria-label="${name}">${I(icon)}<span class="ds-feature__segment-label" aria-hidden="true">${text}</span></button>`).join("")}</div>`;

module.exports = [
  // ============================ DISPLAY ============================
  {
    id: "card",
    name: "Card",
    group: "Display",
    source: "src/shared/ui/common.ts (card, listCard, rowsCard), src/shared/ui/layout.tsx (Card, ListCard)",
    summary: "The basic surface: solid `surface`, radius 20, hairline border, faint tinted shadow. Groups related content.",
    use: ["Any group of content or fields.", "Lists (list card) and settings groups (rows card)."],
    avoid: ["The screen's headline figure: use Feature card.", "Nesting cards inside cards."],
    anatomy: ["Surface: `surface`, radius `card`, hairline `border`, `shadow.card`", "Padding 16; gap 12 between children", "Optional title 20 extra-bold"],
    variants: [["default", "Padding 16, gap 12."], ["list", "No padding, clipped: rows bring their own 16 on every side."], ["rows", "Children separated by 1px `divider`, each with 16 above and below (the card gives 16 at the sides), so every side is 16."], ["soft", "`surfaceSoft`, no shadow: secondary panels inside forms."], ["rows: empty note", "No rows yet: one `muted` 14 medium line in their place (\"Nothing shared with this group yet.\") with a row's 16 above and below, never a bare line against the card's edges."], ["rows: footer", "Content after the last row (a button, a show-more): 16 below, 12 between its children."], ["tinted", "A summary card colored by its state: the state's soft color at 0.7 opacity over `surface`. A full-width total on its own line (17 extra-bold, line 24, fitted down to 14, never broken) in the state color (mixed 62% toward `text` in light), 12/16 `subtle` sub-lines 2 above, then the buttons: compact, gap 8, each growing to share the row and taking a full line each when they wrap."]],
    sizes: [["default", "Full width of the column"]],
    states: { default: "Static surface.", pressed: "Tappable cards: opacity 0.85.", focus: "Web: accent ring.", disabled: "Opacity 0.45.", loading: "Keep the card, show a Spinner or Progress bar inside.", error: "Use a Callout inside the card.", selected: "In selection mode a whole selected card (a group of rows) fills with `selection`, edge to edge, no ring." },
    props: [["variant", "'default' | 'list' | 'rows' | 'soft' | 'tinted'", "'default'", ""], ["tone", "'positive' | 'negative' | 'warning' | 'accent'", "—", "Tinted card"], ["empty", "string", "—", "Rows card: the note shown when there are no rows"], ["title", "string", "—", ""], ["onPress", "() => void", "—", "Makes the whole card a button"], ["children", "node", "—", ""]],
    tokens: ["surface", "border", "shadow.card", "radius.card", "space.lg", "space.md", "divider", "surfaceSoft"],
    a11y: ["Tappable cards are one button with a clear name; avoid buttons inside a tappable card."],
    dos: ["Stack cards with 12 between them (16 in forms)."],
    donts: ["Use transparent or gradient cards over decoration."],
    html: `<div class="ds-stack">
  <section class="ds-card"><h3 class="ds-card__title">Card title</h3><p style="margin:0;color:var(--ds-subtle)">A card holds related content with 16 padding and 12 between children.</p></section>
  <section class="ds-card ds-card--rows">
    <div class="ds-detail"><span class="ds-detail__label">List</span><span class="ds-detail__value">Home</span></div>
    <div class="ds-detail"><span class="ds-detail__label">Due</span><span class="ds-detail__value">Fri, 11 Dec</span></div>
  </section>
  <section class="ds-card ds-card--rows"><p class="ds-card__note">Nothing shared with this group yet.</p></section>
  <section class="ds-card ds-card--tinted" style="--ds-card-tone:var(--ds-positive);--ds-card-tone-soft:var(--ds-positive-soft)">
    <div><div class="ds-card__total">Mai Khanh has 3 tasks for you</div><div class="ds-card__sub">2 due this week · last update 14/11</div></div>
    <div class="ds-card__buttons"><button class="ds-btn ds-btn--primary ds-btn--compact">${I("bell")}<span class="ds-btn__label">Send a reminder</span></button><button class="ds-btn ds-btn--secondary ds-btn--compact">${I("share")}<span class="ds-btn__label">Share the list</span></button></div>
  </section>
</div>`,
    rn: `<Card title="Details"><DetailRow label="List" value="Home" /><DetailRow label="Due" value="Fri, 11 Dec" last /></Card>`,
    invented: ["The soft and tinted variant names (the app uses them without naming them)."]
  },
  {
    id: "feature-card",
    name: "Feature card",
    group: "Display",
    source: "src/features/**/DashboardScreen.tsx (hero, heroTop, periodChip, monthChip, monthArrow + PREV_SLOP / NEXT_SLOP, todayButton + TODAY_SLOP / TODAY_POP_MS, calendarBlock, miniFlows / miniChip, heroHeight, switchHeroMode), src/features/**/HeroModeSwitch.tsx (LABEL_HOLD_MS, LABEL_MS, DOT, FoldingSegment, iconsOnly), src/features/**/HeroCalendar.tsx (useMonthCalendar), src/domain/monthCalendar.ts (DashboardHeroMode, CalendarFlow, shiftMonth), src/shared/format.ts (periodChipLabel), src/shared/ui/common.ts (PRESSED_OPACITY, DIMMED_OPACITY, SELECTED_FILL, SWITCH_DURATION_MS)",
    summary: "The one gradient surface: the headline figure of a main screen with a filter chip, two sub-figures and a footnote; or, in calendar mode, a month of its own with three filter chips over a month calendar.",
    use: ["Top of a main screen, once: the number the user opens the app for.", "Calendar mode: when the days of a month matter as much as the total."],
    avoid: ["More than one per screen.", "Content that is not a summary."],
    anatomy: [
      "Surface: radius `xl` 24, `shadow.raised`, min height 210, padding 20, gap 12, gradient `heroStart` → `heroEnd` (top-left to bottom-right)",
      "Decoration (optional) along the right or bottom edge at the hero decor opacity",
      "Top row: one line, gap `space.label` 6. Numbers mode: filter chip (+ reset chip when filtered). Calendar mode: month navigator. Then the view switch, pushed to the end. The switch and the reset chip keep their size; the chip gives way (short label, then an ellipsis)",
      "Filter chip (numbers mode): min 32, padding 0 × `space.sm` 8, gap `space.xs` 4, frosted `heroFrosted`, icon 15 + 13 bold `onHero` + chevron 14. Its label is short: a month (\"Dec 2026\"), whole months (\"Nov – Dec\"), or dates without the current year (\"01/11 – 09/12\"); the filter sheet keeps the full dates. Reset chip: 32 round, frosted, icon 15",
      "Month navigator (calendar mode): one frosted chip, min 32, round: ‹ arrow, short month label (\"Dec 2026\") 13 bold `onHero` centered (min width 64), › arrow. The arrows take the chip's ends, 44 × 32 with chevron 16 `onHero`, and reach 48 × 48 with their slop (8 up and down, 4 outward; never inward, toward the label). The label does nothing, so a missed tap on an arrow is harmless",
      "This month button (calendar mode): in the top row right after the month navigator (6 + 8 = 14 apart), only when another month is shown: 32 round, frosted, icon only (`calendar-today` 16 `onHero`), named \"This month\". Its slop is 6 up and down and 12 outward (away from the arrows), none toward the navigator, so it is 44 tall and never overlaps the next arrow's slop. It zooms in and out over 160ms",
      "View switch: two segments \"Totals | Calendar\" on a frosted track, radius `round`, padding 2, pushed to the end of the row. Words: each segment shows its word only (12 bold), 28 high, as wide as the word + 16. Folded: each segment is a 28 circle with its icon only (`chart-bar`, `calendar` 15), so the switch is 60 wide. The other segment `onHeroMuted`, the selected one `onHero` on `onHero` at `fill.selected` 20%. 44 tall to tap: 8 of slop up and down, plus 8 outward at the two ends",
      "Folding: the words show when the switch appears, each time the screen is shown again and after every switch; 3 s later each segment's width runs to 28 over `motion.foldMs` 280 (ease-out cubic) while the word fades out and the icon fades in over it. It folds toward the right end of the row, so the chips beside it do not move. While the This month button is out the switch stays folded, with no words phase (the row has no room for both)",
      "Numbers mode: label 13 semiBold `onHeroMuted`; headline figure 32, max 84% width, one line; two sub-figure chips (gap 8, max 88%): radius `lg`, frosted, padding 12, UPPERCASE caption + figure 15",
      "Calendar mode block: 12 (`space.md`) from the card's edge instead of 20, for wider days; gap 12. Three filter chips (gap 8) with the shown month's totals: radius `md` (24 − 12, nested in the card's `xl`), frosted, padding `space.label` 6 × `space.sm` 8, gap 1; caption `micro` 10 bold UPPERCASE `onHeroMuted`; figure `body` 14 in the sign color, one line. Then a Month calendar straight on the card (no panel), its edges in line with the chips",
      "Filter chips: one is always chosen (Net by default): `onHero` at `fill.selected` 20% over the frost; the others at `opacity.dimmed` 0.6. Tap a chip to show only that on the calendar, tap the chosen one again to go back to Net; long press opens the list on that month and filter",
      "Footnote 12 medium `onHeroMuted`, both modes: the count for what is shown (\"18 items in this period\" / \"18 items in this month\")",
      "Switching views: the card's height runs from the old to the new content's height over `motion.switchMs` 250, ease-out cubic, then lets go (\"auto\") so later content changes are not cut off; the new content fades in a fifth of the duration late. The gradient and art fill the card at any height. Not on the first render, not with reduced motion",
      "Hidden values (optional, from the App header's eye button): the totals (headline, sub-figures, the three filter chips) show as \"••••••\" in `onHero`, without sign, sign color or compact form; counts and dates stay; each line keeps its height. The calendar's days keep their own figures and tint (one day is a record, not a total). The buttons that would explain or reveal a total (a \"?\" beside it, an \"i\" on a sub-figure, its long press) are left out, and a breakdown sheet that is open closes"
    ],
    variants: [
      ["numbers mode", "Filter chip, headline figure and two sub-figures (the default)."],
      ["calendar mode", "Month navigator, three filter chips and a Month calendar for a month and a filter of its own. The screen's filter is hidden, not changed."],
      ["plain figure", "`onHero`."],
      ["directional figure", "`onHeroPositive` / `onHeroNegative` with a sign."]
    ],
    sizes: [["numbers", "min height 210"], ["calendar", "about 420 at 360 wide (top row, filter chips, a 5-week month of 44 days, footnote); about 470 for a 6-week month"]],
    states: { default: "As described.", pressed: "Chips, arrows, segments and the This month button: `opacity.pressed` 0.82. A dimmed filter chip multiplies both (0.6 × 0.82): it gets dimmer, never lights up. Tapping the figure may open details.", focus: "Web: ring in `onHero` at 40% (house default).", disabled: "Not applicable: the This month button is left out on this month.", loading: "Figure replaced by a Spinner in `onHero` (house default); in calendar mode the grid shows with empty amounts, and the previous month's figures are not shown while the next one loads.", error: "Not applicable.", selected: "View switch and filter chips: `onHero` at `fill.selected` 20%; the view switch also turns the text `onHero`, the other filter chips are dimmed." },
    props: [
      ["mode", "'numbers' | 'calendar'", "'numbers'", "Remembered as a setting"],
      ["onModeChange", "(mode) => void", "—", "Without it there is no view switch"],
      ["label", "string", "—", ""],
      ["value", "string", "—", "Formatted figure"],
      ["tone", "'plain' | 'positive' | 'negative'", "'plain'", ""],
      ["filter", "{ icon, label, onPress, onReset? }", "—", "Numbers mode; label in its short form"],
      ["stats", "{ icon, label, value, tone? }[2]", "—", "Numbers mode"],
      ["month", "string ('yyyy-mm')", "this month", "Calendar mode; back to this month on each start"],
      ["onMonthChange", "(month) => void", "—", "Arrows and the This month button"],
      ["miniStats", "{ key, label, value, tone? }[3]", "—", "Calendar mode: the shown month's totals"],
      ["calendarFilter", "string", "the first chip's key", "Calendar mode: the chosen chip (its own, like the month)"],
      ["onCalendarFilterChange", "(key) => void", "—", "Tap: that key, or the first again when tapping the chosen one"],
      ["onOpenMonth", "(key, month) => void", "—", "Long press on a chip"],
      ["calendar", "MonthCalendar props", "—", "Calendar mode"],
      ["footnote", "string", "—", ""],
      ["masked", "boolean", "false", "Hidden values"],
      ["decor", "ReactNode", "—", ""]
    ],
    tokens: ["heroStart", "heroEnd", "onHero", "onHeroMuted", "heroFrosted", "onHeroPositive", "onHeroNegative", "radius.xl", "radius.lg", "radius.md", "radius.round", "space.label", "space.sm", "space.xs", "space.md", "text.micro", "shadow.raised", "text.hero", "opacity.pressed", "opacity.dimmed", "fill.selected", "motion.switchMs", "motion.foldMs"],
    a11y: ["Read as one summary: label, figure, then the stats; decoration hidden from assistive tech.", "View switch: two buttons named \"Show totals\" / \"Show month calendar\" (folded or not), the current one marked selected; the visible label is hidden from assistive tech.", "Month navigator: \"Previous month\", \"Next month\"; the month label is plain text. \"This month\" is a button of its own.", "Filter chips: buttons marked selected, with the hint \"Long press to open this month in the list\".", "No fade, height or fold animation with reduced motion: changes happen at once."],
    dos: ["Shrink the figure to fit one line, then switch to a compact form.", "Remember the mode. Switching it changes only what the card shows: the filter is hidden in calendar mode, never reset.", "Give the calendar its own month and filter, starting on this month each time the app starts; its chips and footnote count that month.", "Keep the top row on one line with short labels; let the chip give way, never the switch.", "Nest radii: an inner block's radius is the outer radius minus its inset (24 − 12 = 12; 12 − 4 ≈ 6)."],
    donts: ["Put body text or lists on the gradient. The only exception is the Month calendar in calendar mode, its days solid.", "Use three stat chips in numbers mode: three is for calendar mode only, where they are smaller.", "Show the filter chip and the month navigator together: one period control at a time.", "Show the switch as bare icons from the start: it says both modes in words when it appears and after each switch, and only then folds (the one exception: while the This month button is out).", "Make the month label a button, or let the This month button's slop reach toward the arrows: a missed tap must never jump months.", "Light up a dimmed chip when pressed: press dims further.", "Animate the first render or anything beyond the fade, the height and the fold."],
    html: `<div class="ds-stack">
<section class="ds-feature">
  <svg class="ds-feature__decor" viewBox="0 0 328 230" preserveAspectRatio="xMaxYMax slice" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.2"><circle cx="318" cy="236" r="40"/><circle cx="318" cy="236" r="72"/><circle cx="318" cy="236" r="104"/><circle cx="318" cy="236" r="136"/></g><circle cx="236" cy="96" r="8" fill="currentColor" opacity=".5"/></svg>
  <div class="ds-feature__top"><button class="ds-feature__chip">${I("calendar")}<span>This week</span>${I("chevron-down", 14)}</button>${SWITCH("numbers")}</div>
  <div class="ds-feature__label">Tasks done</div>
  <div class="ds-figure ds-feature__value">12 / 18</div>
  <div class="ds-feature__stats">
    <div class="ds-feature__stat"><div class="ds-feature__stat-head">${I("check-circle")}<span class="ds-feature__stat-label">Today</span></div><div class="ds-figure ds-feature__stat-value ds-feature__value--positive">+5</div></div>
    <div class="ds-feature__stat"><div class="ds-feature__stat-head">${I("pulse")}<span class="ds-feature__stat-label">Focus</span></div><div class="ds-figure ds-feature__stat-value">6h 40m</div></div>
  </div>
  <div class="ds-feature__foot">18 tasks in this period</div>
</section>
<section class="ds-feature">
  <div class="ds-feature__top"><div class="ds-feature__month"><button class="ds-feature__month-arrow" aria-label="Previous month">${I("chevron-left", 16)}</button><span class="ds-feature__month-label">Nov 2026</span><button class="ds-feature__month-arrow" aria-label="Next month">${I("chevron-right", 16)}</button></div><button class="ds-feature__today" aria-label="This month">${I("calendar-today")}</button>${SWITCH("calendar", true)}</div>
  <div class="ds-feature__calendar">
    ${MINIS("all")}
    ${CAL({ today: 0, month: "Nov", lead: 6, length: 30 })}
  </div>
  <div class="ds-feature__foot">62 tasks in this month</div>
</section>
<section class="ds-feature" style="min-height:0">
  <div class="ds-feature__top"><button class="ds-feature__chip">${I("calendar")}<span>01/11 – 09/12</span>${I("chevron-down", 14)}</button><button class="ds-feature__reset" aria-label="Reset period">${I("filter-reset")}</button>${SWITCH("numbers", true)}</div>
  <div class="ds-feature__foot">A range: short dates, one line; the chip gives way, never the switch (folded here, as it rests after 3 s).</div>
</section>
</div>`,
    statesDemo: [["Filter chips: Missed chosen, Done pressed", `<section class="ds-feature" style="min-height:0"><div class="ds-feature__calendar" style="margin-top:0">${MINIS("missed", "done")}</div></section>`], ["View switch: labelled, then folded after 3 s", `<section class="ds-feature" style="min-height:0"><div class="ds-feature__top">${SWITCH("numbers")}</div><div class="ds-feature__top">${SWITCH("numbers", true)}</div></section>`], ["Hidden values", `<section class="ds-feature" style="min-height:0"><div class="ds-feature__label">Tasks done</div><div class="ds-figure ds-feature__value">••••••</div></section>`]],
    rn: `<FeatureCard mode={mode} onModeChange={setMode} filter={{ icon: "calendar", label: "This week", onPress: pickPeriod }}
  label="Tasks done" value="12 / 18" stats={stats}
  month={calendarMonth} onMonthChange={setCalendarMonth}
  miniStats={[{ key: "all", label: "Net", value: "+26", tone: "positive" }, { key: "done", label: "Done", value: "+44", tone: "positive" }, { key: "missed", label: "Missed", value: "−18", tone: "negative" }]}
  calendarFilter={calendarFilter} onCalendarFilterChange={setCalendarFilter} onOpenMonth={openMonth}
  calendar={{ days, onOpenDay }} footnote={mode === "calendar" ? "62 tasks in this month" : "18 tasks in this period"} masked={valuesHidden} />`,
    invented: ["Focus and loading looks."]
  },
  {
    id: "month-calendar",
    name: "Month calendar",
    group: "Display",
    source: "src/features/**/HeroCalendar.tsx (HeroCalendar, HEAT_MIX, TONE_DEPTH, opaqueColor base and quiet, useMonthCalendar), src/domain/monthCalendar.ts (monthGrid, rankHeat, monthCalendar, CalendarFlow), src/theme/color.ts (mixColor, contrastRatio, readableOn), src/shared/ui/common.ts (QUIET_FILL, PRESSED_OPACITY)",
    summary: "A month as a Monday-first grid: each day shows its number and a compact signed amount, tinted green when it gained and red when it lost, stronger by its rank among the month's days of that sign.",
    use: ["A month at a glance, where the big days should stand out on both sides.", "Jumping to one day: tapping a day opens that day's items with the calendar's filter."],
    avoid: ["Picking a date for a field: use Date field.", "Several months, or a scrolling calendar."],
    anatomy: [
      "Grid: straight on the Feature card, no panel, its edges in line with the filter chips (12 in from the card's edge); weekday row and weeks `space.xs` 4 apart",
      "Month: its own, chosen with the Feature card's month navigator (not the screen's filter); this month at each start. Filter: the Feature card's chosen chip (Net shows both)",
      "Weekday row: 7 columns, Monday to Sunday, caption 11 bold `onHeroMuted`, `space.xxs` 2 above and below",
      "Weeks: 4 to 6 rows of 7 cells, `space.xs` 4 between cells and between rows; bare blank cells before the 1st and after the last day",
      "Day cell: height `size.calendarCell` 44 (about 40 wide at 360), radius `sm` 10 (`md` would nest exactly in the card's `xl` from 12 in; one step smaller keeps a 40 day square, not a pebble); a quiet fill even without data, so the grid reads as days: `onHero` at `fill.quiet` 7% flattened onto the card's middle color, solid, so the card's art never shows through a day. Centered, gap 2: day number `label` 12 bold `onHero`, then the amount. Every day is tappable",
      "Amount: `micro` 10 bold, lining figures, signed and compact (\"+3\", \"−1.2k\"): `onHeroPositive` / `onHeroNegative` by sign, `onHeroMuted` at zero (\"0\"). A blank line when there is nothing, so every day number sits at the same height. Shrinks to fit (down to 80%), never wraps",
      "Tone: Net mode by the sign of the day's net (gained green, lost red); a single-measure filter shows only its days, in its color",
      "Heat: each tone ranked on its own (rankHeat): its days sorted by amount, smallest first, cut into four equal shares (level = ceil(rank ÷ n × 4)); equal amounts share the level of the group's highest rank; a lone day is the strongest. So one huge day does not leave every other day pale",
      "Tint: the tone color deepened 15% toward `heroStart`, laid at 55 / 70 / 85 / 100% for levels 1 to 4 over the card's frosted tone flattened onto its middle color (the tints keep the colors they had on the old frosted panel; never fainter than 55%: a faint red over a teal or green surface reads grey-brown)",
      "Hidden values: days keep their number, their figure and their tint: a day is one record, not a total (the totals around the calendar hide)",
      "Text on a tint: the number and the amount both take `onHero` or `heroStart`, whichever has the higher contrast on that tint (readableOn; 3.4:1 or more in every reference palette)",
      "Today: 1.5 `onHero` outline inside the cell"
    ],
    variants: [["on the feature card", "No panel, solid days, on-hero roles (the reference app)."], ["on a card", "`ds-cal--card`: `surfaceSoft` panel, padding 4, radius 14 (the day's 10 + 4), `text` / `muted`, tones `positive` / `negative` deepened toward `text`, quiet fill `text` at 7%; tinted text picked by contrast (the demo uses `onAccent`)."]],
    sizes: [["cell", "44 high, a seventh of the width"], ["grid", "about 228 / 276 / 324 high for 4 / 5 / 6 weeks"]],
    states: { default: "As described.", pressed: "Day: `opacity.pressed` 0.82.", focus: "Web: 2px outline in the text color, inside the cell.", disabled: "Not applicable: every day can be opened.", loading: "Draw the grid at once with blank amounts; fill them when the totals arrive. Never show the previous month's figures on the new month's days. Changing the filter reads nothing again.", error: "Blank amounts (the grid still works as a date jump).", selected: "No selected day: today has the outline, and tapping a day opens it." },
    props: [["month", "string ('yyyy-mm')", "this month", "Its own month"], ["days", "Record<date, { value, tone, heat }>", "—", "Built for the filter: value signed, tone by sign, heat by rank"], ["filter", "string", "'all'", "What the days show"], ["today", "string", "the device's date", ""], ["onOpenDay", "(date, filter) => void", "—", "Opens that day with the same filter"], ["formatAmount", "(n) => string", "compact signed", ""]],
    tokens: ["heroFrosted", "heroStart", "heroEnd", "onHero", "onHeroMuted", "onHeroPositive", "onHeroNegative", "radius.sm", "space.xxs", "space.xs", "text.label", "text.micro", "text.caption", "size.calendarCell", "fill.quiet", "opacity.pressed"],
    a11y: ["Each day is a button named with its full date and its figures for the filter (\"9 Dec: done 4, missed 1\"; \"9 Dec: missed 1\"), not the short amount.", "Color is never the only signal: the amount shows the sign and figure as text.", "Text on a tint is picked by contrast, at least 3:1."],
    dos: ["Keep the amount line even when it is empty, so the day numbers line up.", "Start the week on Monday unless the audience's week starts on Sunday.", "Read the month only while it is shown.", "Rank each tone on its own.", "Make every day's fill solid, so decoration behind the card never shows through."],
    donts: ["Use more than four heat levels, or tints fainter than 55%.", "Scale the heat by the month's biggest day: one outlier leaves the rest pale.", "Pick the text color on a tint by eye: compare contrast.", "Wrap or cut the amount: shrink it, then use a shorter form.", "Tie the calendar to the screen's filter: it has its own month and filter."],
    html: `<section class="ds-feature" style="min-height:0">${CAL()}</section>
<section class="ds-feature" style="min-height:0">${CAL({ flow: "missed" })}</section>
<div class="ds-card">${CAL({ card: true })}</div>`,
    statesDemo: [["Heat 1–4 by tone, quiet, today, pressed", `<div class="ds-cal ds-cal--card" style="width:100%"><div class="ds-cal__week">${[1, 2, 3, 4].map((h) => `<button class="ds-cal__day" data-tone="positive" data-heat="${h}"><span class="ds-cal__num">${h}</span><span class="ds-cal__net">+${h * 2}</span></button>`).join("")}<button class="ds-cal__day"><span class="ds-cal__num">5</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day is-today"><span class="ds-cal__num">6</span><span class="ds-cal__net">&nbsp;</span></button><button class="ds-cal__day is-pressed"><span class="ds-cal__num">7</span><span class="ds-cal__net">&nbsp;</span></button></div><div class="ds-cal__week">${[1, 2, 3, 4].map((h) => `<button class="ds-cal__day" data-tone="negative" data-heat="${h}"><span class="ds-cal__num">${h + 7}</span><span class="ds-cal__net">−${h * 2}</span></button>`).join("")}<button class="ds-cal__day is-focused"><span class="ds-cal__num">12</span><span class="ds-cal__net">&nbsp;</span></button><span class="ds-cal__blank"></span><span class="ds-cal__blank"></span></div></div>`]],
    rn: `<MonthCalendar month={calendarMonth} days={days} filter={calendarFilter} onOpenDay={openDay} />`,
    invented: ["The card variant.", "Focus outline, loading and error behaviour."]
  },
  {
    id: "medal",
    name: "Medal",
    group: "Display",
    source: "src/features/**/BadgesScreen.tsx (medal tiles), src/features/**/challengeText.ts (TIER_COLORS, tierColor), src/features/**/RewardCelebration.tsx (large medal), src/domain/rewards.ts (tiers 1 / 3 / 5), src/theme/color.ts (softTint)",
    summary: "An earned achievement: a round medal in a fixed bronze, silver or gold, holding the glyph of what was achieved, with its tier and how it was earned under it.",
    use: ["Achievements with tiers (bronze for the first time, silver at 3, gold at 5).", "A grid of every medal, earned or not, so the next one is in view."],
    avoid: ["Counts or statuses: use Badge or Pill.", "Ranking people against each other."],
    anatomy: ["Medal: 48 circle, 2px ring in the metal, filled with the metal over `surface` at 19.2% (32% dark), the achievement's glyph 22 in the metal", "Metals (fixed, the same in every palette; only light/dark changes them): bronze `#834A20` / `#F6C59E`, silver `#535E6B` / `#CBD3DD`, gold `#725400` / `#F2CB55`. Each reads 4.5:1 or more on surfaces and on its own tint", "Tile: three per row (flex 1, gap 8), `surfaceSoft`, radius `lg`, padding 12 vertical, gap 4, centered", "Under the medal: tier name 12 bold `text`, then a caption 11 medium `muted`, centered (\"Earned\", \"3 completions\")", "Group header (optional): \"Done 2 times · 1 more for silver\", or \"· every medal earned\""],
    variants: [["earned", "As above."], ["not earned", "`surfaceSunken` fill, no ring, `lock` 22 in `subtle`; medal and tier name at `opacity.dimmed` 0.6, the caption at full strength so the way to earn it stays readable."], ["large", "88 circle, 3px ring, `award` 44: the celebration sheet."]],
    sizes: [["tile", "48"], ["large", "88"]],
    states: { default: "Earned or not earned.", pressed: "Tiles are not buttons.", focus: "Not applicable.", disabled: "The not-earned look.", loading: "Not applicable.", error: "Not applicable.", selected: "Not applicable." },
    props: [["tier", "'bronze' | 'silver' | 'gold'", "—", ""], ["icon", "IconName", "—", "What was achieved"], ["earned", "boolean", "false", ""], ["caption", "string", "—", ""], ["size", "48 | 88", "48", ""]],
    tokens: ["surfaceSoft", "surfaceSunken", "surface", "subtle", "muted", "text", "opacity.dimmed", "radius.lg", "metal colors (fixed)"],
    a11y: ["One name per tile: \"Reading · Silver: earned\" / \"Reading · Gold: not earned yet\".", "The metal is decoration: the tier is always written."],
    dos: ["Use the metal for anything that names a tier (a hint icon, a celebration line), so it reads as the same medal.", "Keep the glyph of the achievement inside the medal; the tier is the color, not another icon.", "Never take a medal back once earned."],
    donts: ["Take the metals from the palette: they are fixed so gold always looks like gold.", "Dim the caption: it says how to earn the medal."],
    html: `<div class="ds-medal-grid">
  <div class="ds-medal-tile" style="--ds-metal:var(--ds-metal-bronze)"><span class="ds-medal">${I("book")}</span><span class="ds-medal-tile__tier">Bronze</span><span class="ds-medal-tile__caption">Earned</span></div>
  <div class="ds-medal-tile" style="--ds-metal:var(--ds-metal-silver)"><span class="ds-medal">${I("book")}</span><span class="ds-medal-tile__tier">Silver</span><span class="ds-medal-tile__caption">Earned</span></div>
  <div class="ds-medal-tile is-locked" style="--ds-metal:var(--ds-metal-gold)"><span class="ds-medal">${I("lock")}</span><span class="ds-medal-tile__tier">Gold</span><span class="ds-medal-tile__caption">5 completions</span></div>
</div>
<div style="display:flex;justify-content:center;margin-top:16px"><span class="ds-medal ds-medal--large" style="--ds-metal:var(--ds-metal-silver)">${I("award")}</span></div>`,
    rn: `<MedalTile tier="silver" icon="book" earned caption={t("Earned")} />`,
    invented: ["The web variables `--ds-metal-bronze/silver/gold` (the app keeps the metals in one table in code)."]
  },
  {
    id: "tile",
    name: "Tile",
    group: "Display",
    source: "src/shared/ui/ledger.tsx (Metric, MetricGrid), src/shared/ui/layout.tsx (StatTile, StatRow)",
    summary: "Small figure blocks: Tiles (two per row, on `surface`) and Stat tiles (three per row, on `surfaceSoft`).",
    use: ["A few key figures side by side under the feature card or inside a card."],
    avoid: ["Long text or lists inside a tile."],
    anatomy: ["Tile: min height 104, `flexBasis 45%`, gap 12, radius `card`, 1px `border`, `surface`, padding `space.inset` (14), `shadow.card`", "Tile header: 34 round tinted icon (18) + label 12 bold `muted` (2 lines)", "Tile figure: 18, tone color, one line (shrinks to 14, then compact)", "Stat tile: min height 72, `flexBasis 30%`, gap 8, radius `lg`, `surfaceSoft`, padding 12; figure 20 over UPPERCASE caption"],
    variants: [["tile", "With icon and tone."], ["stat tile", "Compact, inside cards."], ["choice tile", "A pickable option with a preview (a look, a layout): radius `lg`, 1.5px `border`, `surface`, a 64 × 56 preview (radius `md`), the name, and a hint line under it (icon 14, 3 down so it sits on the first line, gap 4, 12 medium `muted`). Chosen: 1.5px `accent` border on `selection` with a 26 round `accent` check. Locked: see below."], ["locked", "An option that has to be earned or is not open yet: a 22 round lock badge on the preview's top-right corner (at −5; `surfaceRaised`, 1px `borderStrong`, `lock` 12 `subtle`); only the preview dims to `opacity.dimmed` 0.6, the name and hint stay full strength. The hint says how to open it (\"Complete 3 reading goals to unlock\", with an `award` icon in the medal's metal; \"Opens on 01/12\" with a `calendar` icon in `subtle`). Tapping it opens a help sheet that explains, instead of choosing it. The option in use is never shown locked."], ["about to lock", "An earned option kept by staying active: the hint turns `warning` with a `clock` icon (\"Keep it: complete a goal within 5 days\") from 7 days before it locks. An option open for a limited time says until when, in `accent` with a `calendar` icon (\"Open until 26/12\"), with a second `muted` line on how to keep it longer."]],
    sizes: [["tile", "2 per row"], ["stat", "3 per row, wraps"], ["choice", "preview 64 × 56"]],
    states: { default: "Static.", pressed: "Tappable tiles: opacity 0.85.", focus: "Web: accent ring.", disabled: "Locked choice tile: dims its preview only, stays tappable to explain.", loading: "Figure shows \"—\" until loaded (house default).", error: "Not applicable.", selected: "Choice tile: 1.5px `accent` border on `selection` + 26 check. Other tiles: 1px `accent` border (house default)." },
    props: [["label", "string", "—", ""], ["value", "string", "—", ""], ["icon", "IconName", "—", "Tile only"], ["tone", "'positive' | 'negative' | 'warning' | 'neutral' | 'tertiary'", "'neutral'", ""], ["onPress", "() => void", "—", ""]],
    tokens: ["surface", "surfaceSoft", "border", "muted", "status colors", "radius.card", "radius.lg", "shadow.card"],
    a11y: ["Read label then value; tappable tiles are buttons.", "Choice tiles are radio buttons; a locked one is marked disabled and its hint is part of its name. A \"?\" Help button beside a locked or time-limited option explains the rule."],
    dos: ["Use the tone color only when the figure has a meaning (overdue, done)."],
    donts: ["Let a figure wrap to two lines."],
    html: `<div class="ds-tile-grid">
  <button class="ds-tile"><span class="ds-tile__head"><span class="ds-tile__icon" style="background:var(--ds-positive-soft);color:var(--ds-positive)">${I("check-done")}</span><span class="ds-tile__label">Done this week</span></span><span class="ds-figure ds-tile__value ds-figure--positive">24</span></button>
  <button class="ds-tile"><span class="ds-tile__head"><span class="ds-tile__icon" style="background:var(--ds-negative-soft);color:var(--ds-negative)">${I("alert")}</span><span class="ds-tile__label">Overdue</span></span><span class="ds-figure ds-tile__value ds-figure--negative">3</span></button>
</div>
<div class="ds-stat-row">
  <div class="ds-stat"><span class="ds-figure ds-stat__value">18</span><span class="ds-stat__label">Open</span></div>
  <div class="ds-stat"><span class="ds-figure ds-stat__value">6h</span><span class="ds-stat__label">Focus</span></div>
  <div class="ds-stat"><span class="ds-figure ds-stat__value">92%</span><span class="ds-stat__label">On time</span></div>
</div>
<div class="ds-choice-grid" role="radiogroup" aria-label="Look">
  <button class="ds-choice is-selected" role="radio" aria-checked="true"><span class="ds-choice__preview" style="background:linear-gradient(135deg,var(--ds-hero-start),var(--ds-hero-end))"></span><span class="ds-choice__check">${I("check")}</span><span class="ds-choice__name">Calm</span><span class="ds-choice__hint">${I("palette")}<span>Always open</span></span></button>
  <button class="ds-choice is-locked" role="radio" aria-checked="false" aria-disabled="true"><span class="ds-choice__swatch"><span class="ds-choice__preview" style="background:linear-gradient(135deg,var(--ds-label-3),var(--ds-label-6))"></span><span class="ds-choice__lock">${I("lock")}</span></span><span class="ds-choice__name">Sunrise</span><span class="ds-choice__hint">${I("award")}<span>Complete 3 reading goals to unlock</span></span></button>
  <button class="ds-choice" role="radio" aria-checked="false"><span class="ds-choice__preview" style="background:linear-gradient(135deg,var(--ds-label-8),var(--ds-label-2))"></span><span class="ds-choice__name">Forest</span><span class="ds-choice__hint is-warning">${I("clock")}<span>Keep it: complete a goal within 5 days</span></span></button>
</div>`,
    rn: `<TileGrid>
  <Tile icon="check-done" label="Done this week" value="24" tone="positive" />
  <Tile icon="alert" label="Overdue" value="3" tone="negative" onPress={showOverdue} />
</TileGrid>`,
    invented: ["Loading and selected looks."]
  },
  {
    id: "list-row",
    name: "List row",
    group: "Display",
    source: "src/shared/ui/ledger.tsx (item row), src/shared/ui/layout.tsx (NavRow, DetailRow), src/shared/ui/common.ts, src/features/**/AccountsScreen.tsx (rows with a warning title and a reason line), src/features/**/accountLook.tsx (AccountMark box)",
    summary: "The row of every list: leading icon tile, a title that may wrap, a meta line, and a trailing figure, status or chevron.",
    use: ["Lists of items inside a list card.", "Settings and navigation (nav row).", "Label/value details (detail row)."],
    avoid: ["Rows outside a card (they lose their dividers and surface)."],
    anatomy: ["Row: padding `space.lg` 16 on **all four sides**, gap 12, `surface`; height = content + 32 (74 with a 42 tile), no min-height", "Leading: Icon tile 42 (optional badge), Avatar, or Selection mark, **top-aligned**: its top edge is level with the title's top edge, however many lines the title or subtitle take", "Title: 14/19 bold, up to 2 lines", "Meta: 12/16 medium `muted`, one line, parts joined by a 3px `placeholder` dot, 3 above; or a Subtitle (12/16 `muted`, 2 above) that may wrap to several lines", "Tags (optional): Row tags, 4 above", "Trailing: figure 14 (never wraps) or Pill, both on the title's first line; chevron 18 (or a switch) centered vertically; small marker below the figure (gap 3)", "Divider: 1px `divider` between rows", "Leading box for logos: when some rows lead with a wide logo plate (about 1.9 : 1) and others with a round icon, every row gets a box as wide as the plate, so the titles line up", "Needs attention (optional): the title takes the state's text color (`warning` soon, `dangerText` past or blocked) and one more meta line under the first says why (12/16 in the same color); the leading icon fades (`opacity.dimmed`) for an item that is closed", "Action line (optional): under the text, 8 above, starting where the text starts (leading width + 12): one tonal Pill button for the action that fits this item, then, pushed to the end, 32 round `surfaceSoft` icon buttons (`add` 17, `more` 18, in `accent`; hit slop 6 makes them 44). One line that never wraps; `more` opens a sheet with every action. Hidden in selection mode"],
    variants: [["item row", "As above."], ["nav row", "Same 16 padding, icon tile radius `md` with icon 20, subtitle 2 above, chevron. When the tap does something other than the title says (a summary row that opens the only item waiting), name the row after the tap (\"Review the Book club invite\")."], ["detail row", "Min 46, label 14 medium `muted` left, value 14 bold right, hairline divider. Leave out rows with no value instead of showing \"-\"."], ["needs attention", "Title in the state color plus a reason line, as above."], ["with action line", "A short line of actions under the text, as above."], ["to-do row", "A compact row for items waiting on the user (due soon, not logged yet): tile 32 centered on the row, title 1 line, meta up to 2 lines whose color says the state (past due `dangerText` bold, today `warning` bold, soon `muted`), joined with a typed \" · \". The title stays `text`. Trailing: the one action as a Pill button (\"Mark done\"); the row tap opens the item or its list. An item that needs a second step gets the step's Pill button under the meta (8 above) and a 42 round `close` icon button in `muted` at the end to dismiss it (named \"Don't log Dentist\")."], ["child row", "Under an opened parent: see Threaded list."]],
    sizes: [["item / nav", "content + 32 (74 with a 42 tile)"], ["to-do", "tile 32, content + 32"], ["detail", "46 min"]],
    states: { default: "`surface`.", pressed: "`surfaceSoft` background (not while selected).", focus: "Web: accent ring inside the card.", disabled: "Opacity 0.45.", loading: "Not applicable (load the list, not rows).", error: "Not applicable (use a tag or status pill).", selected: "`selection` background, and the leading mark itself turns into a Selected mark of the same size (an `accent` circle with a check at 45% of its size, stroke 2.6, `onAccent`), so selection shows in one spot on every row, nested rows too. In selection mode a tap toggles the row; a long press starts selection." },
    props: [["title", "string", "—", ""], ["meta", "string[]", "—", "Joined with a dot, one line, ellipsis at the end"], ["attention", "{ tone: 'warning' | 'danger', reason: string }", "—", "Title color and a reason line"], ["accessibilityLabel", "string", "title + meta", "Nav rows whose tap differs from the title"], ["subtitle", "string", "—", "Free text under the title; may wrap"], ["leading", "ReactNode", "—", "IconTile, Avatar, or SelectedMark of the same size while selected"], ["trailing", "ReactNode", "—", "Figure, Pill or chevron"], ["tags", "{ icon, label, color }[]", "—", ""], ["selected", "boolean", "false", ""], ["last", "boolean", "false", "No divider"], ["onPress / onLongPress", "() => void", "—", "Nav rows take a long press too"], ["actions", "ReactNode", "—", "Action line under the text"]],
    tokens: ["surface", "surfaceSoft", "selection", "accent", "onAccent", "divider", "text", "muted", "placeholder", "size.row", "space.md", "space.lg"],
    a11y: ["The row is one button; its name is the title plus meta and trailing value.", "Long-press actions must also be reachable another way (a menu)."],
    dos: ["Let the title wrap and keep the trailing figure whole.", "Keep the same 16 on top, bottom and both sides, whatever the content height.", "Top-align the leading icon with the title; center only the chevron (or switch) at the end.", "Keep a meta line to one line: shorten a list in it (\"shared with Lan, Minh +2\") and let the end ellipsize.", "Give a short action a longer accessible name (\"Remind Mai Khanh\")."],
    donts: ["Put two trailing figures in one row.", "Add a min-height that makes the top and bottom larger than the sides.", "Center the leading icon vertically: with a two-line subtitle it drifts away from the title."],
    html: ROWS + `
<div class="ds-card ds-card--list">
  <div class="ds-row ds-row--nav ds-row--action" role="button" tabindex="0"><span class="ds-icon-tile" style="--ds-tile-color:var(--ds-info)">${I("bell")}</span>
    <span class="ds-row__body"><span class="ds-row__title">Notifications</span><span class="ds-row__subtitle">Reminders, shared-list updates and a weekly summary every Sunday evening</span></span>${I("chevron-right")}</div>
  <div class="ds-row ds-row--nav ds-row--action" role="button" tabindex="0"><span class="ds-icon-tile" style="--ds-tile-color:var(--ds-tertiary)">${I("palette")}</span>
    <span class="ds-row__body"><span class="ds-row__title">Appearance</span><span class="ds-row__subtitle">Brand color, dark mode</span></span>${I("chevron-right")}</div>
</div>
<div class="ds-card ds-card--list">
  <div class="ds-row"><span class="ds-avatar ds-avatar--42">MK</span>
    <span class="ds-row__body"><span class="ds-row__title">Mai Khanh</span><span class="ds-row__meta"><span>2 open tasks</span></span>
      <span class="ds-row__actions"><button class="ds-pill-btn">${I("bell")}Remind</button><span class="ds-row__actions-end"><button class="ds-icon-btn ds-icon-btn--32" aria-label="Add a task for Mai Khanh">${I("add")}</button><button class="ds-icon-btn ds-icon-btn--32" aria-label="More for Mai Khanh">${I("more")}</button></span></span></span></div>
</div>
<div class="ds-card ds-card--list">
  <div class="ds-row ds-row--todo ds-row--action" role="button" tabindex="0"><span class="ds-icon-tile ds-icon-tile--32" style="--ds-tile-color:var(--ds-label-2)">${I("document")}</span>
    <span class="ds-row__body"><span class="ds-row__title">Renew passport</span><span class="ds-row__lines is-late">3 days overdue · 12/11</span></span><button class="ds-pill-btn">${I("check")}Mark done</button></div>
  <div class="ds-row ds-row--todo ds-row--action" role="button" tabindex="0"><span class="ds-icon-tile ds-icon-tile--32" style="--ds-tile-color:var(--ds-label-6)">${I("music")}</span>
    <span class="ds-row__body"><span class="ds-row__title">Piano lesson</span><span class="ds-row__lines is-today">Due today</span></span><button class="ds-pill-btn">${I("check")}Mark done</button></div>
  <div class="ds-row ds-row--todo ds-row--action" role="button" tabindex="0"><span class="ds-icon-tile ds-icon-tile--32" style="--ds-tile-color:var(--ds-label-4)">${I("book")}</span>
    <span class="ds-row__body"><span class="ds-row__title">Return library books</span><span class="ds-row__lines">Due in 2 days · 17/11</span></span><button class="ds-pill-btn">${I("check")}Mark done</button></div>
  <div class="ds-row ds-row--todo"><span class="ds-icon-tile ds-icon-tile--32" style="--ds-tile-color:var(--ds-label-8)">${I("people")}</span>
    <span class="ds-row__body"><span class="ds-row__title">Team lunch</span><span class="ds-row__lines is-accent">Done 14/11 · not logged</span><span class="ds-row__actions"><button class="ds-pill-btn">${I("edit")}Log it</button></span></span><button class="ds-icon-btn ds-icon-btn--plain-muted" aria-label="Don't log Team lunch">${I("close")}</button></div>
</div>`,
    statesDemo: [["Default", `<div class="ds-card ds-card--list" style="width:100%"><div class="ds-row"><span class="ds-icon-tile">${I("note")}</span><span class="ds-row__body"><span class="ds-row__title">Row</span></span></div></div>`], ["Pressed", `<div class="ds-card ds-card--list" style="width:100%"><div class="ds-row is-pressed"><span class="ds-icon-tile">${I("note")}</span><span class="ds-row__body"><span class="ds-row__title">Row</span></span></div></div>`], ["Selected", `<div class="ds-card ds-card--list" style="width:100%"><div class="ds-row is-selected"><span class="ds-selected-mark">${I("check")}</span><span class="ds-row__body"><span class="ds-row__title">Row</span></span></div></div>`], ["Disabled", `<div class="ds-card ds-card--list" style="width:100%"><div class="ds-row is-disabled"><span class="ds-icon-tile">${I("note")}</span><span class="ds-row__body"><span class="ds-row__title">Row</span></span></div></div>`]],
    rn: `<Card variant="list">
  <ListRow leading={<IconTile icon="sprout" color={labelColor("Home")} badge="check" badgeTone="positive" />}
    title="Water the plants" meta={["Home", "Done 08:10"]} trailing={<Pill tone="positive" label="Done" />} onPress={open} />
</Card>`,
    invented: ["Equal 16 padding on all sides with no min-height (the reference app uses 12 top/bottom, 16 sides and a 76 min height, so its rows get 17 or 12 on top and bottom against 16 at the sides)."]
  },
  {
    id: "threaded-list",
    name: "Threaded list",
    group: "Display",
    source: "src/shared/ui/tree.tsx (TreeBranch, TreeItem, TreeStem, TREE_LINE_WIDTH, TREE_GAP), src/features/**/DebtsScreen.tsx and DebtGroupRow.tsx (parent and child rows), src/features/**/DebtPaymentThread.tsx (third level)",
    summary: "A parent row that opens in place onto its child rows, joined by a thin tree line: a spine down from the parent's mark and a rounded elbow into each child.",
    use: ["Items that belong to one parent and are read together: the tasks of a person, the parts of a shared item, the history of one entry.", "Up to two levels under the parent."],
    avoid: ["Deep trees or file browsers.", "Children that make sense on their own: give them their own list."],
    anatomy: ["Line: 1.5 `borderStrong`; the spine is centered on the parent's mark (16 + 42 / 2 = 37 from the card edge)", "Stem: inside the parent, from 4 under its mark to its bottom edge; drawn only while open", "Elbow into each child: radius 8, its arm stops 3 short of the child's content (gap 12 from the spine); it ends at the middle of the child's own mark", "Last child: no straight segment below its elbow, so the line ends in the curve", "Child row: content starts 12 right of the spine; min 52, padding 10 top and bottom, 16 right, gap 12, top-aligned; no dividers and no panel (the line and the indent show the level)", "Child text, one step down: mark 26 (or a 30 photo), title 13/18 semibold, meta 12/16 `muted` 3 below with its figure 13/16 bold on the same line; progress bar 4 (6 in the parent)", "Third level: its line hangs from the child's mark center; one-line rows, min 36, gap 8: date 12 `muted`, note 12 `text` (takes the width), figure 12 bold, right padding 52 so the figures line up with the ones above", "Branch end: 8 under the last child", "Chevron: `chevron-down` / `chevron-up` 17 in a 24 box, `subtle`, on the parent; child chevrons 16 with hit slop 12"],
    variants: [["two levels", "Parent and children."], ["three levels", "A child opens onto its own history (starts folded). Empty: \"No history yet.\" in 12 `muted`, one 36 line."]],
    sizes: [["child row", "min 52"], ["third-level row", "min 36"]],
    states: { default: "Line in `borderStrong`.", pressed: "Pressing any piece of the line turns the whole branch's line `accent`.", focus: "Web: accent ring on the parent row.", disabled: "Not applicable.", loading: "Not applicable.", error: "Not applicable.", selected: "Selection mode: a whole selected group tints its card with `selection`, edge to edge; a selected child tints only its own item (over the gutter, under the line), and two selected neighbours overlap by 1 so no seam shows. The parent is tinted only while folded." },
    props: [["open", "boolean", "false", ""], ["onToggle", "() => void", "—", "Parent tap, chevron and line"], ["lineX", "number", "—", "Spine x: the parent mark's center"], ["anchorY", "number", "—", "Each child: its mark's center"], ["gap", "number", "12", "Spine to child content"]],
    tokens: ["borderStrong", "accent", "subtle", "muted", "selection", "space.md", "space.lg"],
    a11y: ["The line is hidden from screen readers; the chevron stays and carries the open state.", "The fold tap area runs from 14 left of the line to 2 short of the content; the stem's is 28 wide."],
    dos: ["Open and close at once: the line and indent make the change clear without motion.", "Line the child figures up with the parent's."],
    donts: ["Draw dividers between child rows.", "Remove the chevron because the line can be tapped."],
    html: `<div class="ds-card ds-card--list">
  <div class="ds-row ds-row--action ds-thread__parent" role="button" tabindex="0" aria-expanded="true"><span class="ds-avatar ds-avatar--42">MK</span>
    <span class="ds-row__body"><span class="ds-row__title">Mai Khanh</span><span class="ds-row__meta"><span>3 tasks · 1 overdue</span></span></span>
    <span class="ds-thread__chevron">${I("chevron-up")}</span><span class="ds-thread__stem" aria-hidden="true"></span></div>
  <div class="ds-thread" style="--ds-thread-x:37px">
    <div class="ds-thread__item" style="--ds-thread-anchor:23px"><span class="ds-icon-tile ds-icon-tile--round ds-icon-tile--26" style="--ds-tile-color:var(--ds-danger)">${I("alert")}</span>
      <span class="ds-thread__body"><span class="ds-thread__title">Book the venue</span><span class="ds-thread__meta"><span class="is-late">Overdue · 12/11</span><b>2 h</b></span></span></div>
    <div class="ds-thread__item" style="--ds-thread-anchor:23px"><span class="ds-icon-tile ds-icon-tile--round ds-icon-tile--26" style="--ds-tile-color:var(--ds-accent)">${I("check")}</span>
      <span class="ds-thread__body"><span class="ds-thread__title">Send the invitations</span><span class="ds-thread__meta"><span>Due 20/11</span><b>1 h</b></span></span></div>
    <div class="ds-thread__item is-last" style="--ds-thread-anchor:23px"><span class="ds-icon-tile ds-icon-tile--round ds-icon-tile--26" style="--ds-tile-color:var(--ds-tertiary)">${I("note")}</span>
      <span class="ds-thread__body"><span class="ds-thread__title">Write the program notes</span><span class="ds-thread__meta"><span>Due 28/11</span><b>3 h</b></span></span></div>
  </div>
</div>`,
    rn: `<TreeBranch lineX={37} open={open} onToggle={toggle}>
  {tasks.map((t, i) => (
    <TreeItem key={t.id} anchorY={10 + 13} last={i === tasks.length - 1} itemStyle={t.selected && styles.selected}>
      <ChildRow task={t} />
    </TreeItem>
  ))}
</TreeBranch>`,
    invented: ["Web: the line is drawn with borders on each item, not measured SVG paths."]
  },
  {
    id: "icon-tile",
    name: "Icon tile",
    group: "Display",
    source: "src/shared/ui/ledger.tsx (CategoryIcon), src/theme/color.ts (softTint, contrastRatio), src/features/**/brandIconLook.tsx (BrandTile, readableGlyph), src/features/**/BankMark.tsx (BankPlate, BankMark)",
    summary: "A rounded square (or circle) tinted with a solid soft mix of a color, holding a glyph in that color, with an optional state badge.",
    use: ["Leading visual of list rows, select values and menus.", "A label's color identity (from the label palette)."],
    avoid: ["Decoration with no meaning."],
    anatomy: ["Tile: 40 (42 in rows and forms), radius `md + 2` 14", "Background: color mixed 12% over `surface` (20% dark), solid", "Glyph: ~52% of the tile (min 18), the color itself", "Badge (optional): 18 circle, 2px `badgeRing`, bottom-right at -4, glyph 11 stroke 2.6 in `onSignal` on a status color", "In a row: top-aligned with the title, never centered on the row"],
    variants: [["square", "Default."], ["round", "Avatars, menu icons, tile icons."], ["small (28)", "Inside select values."], ["brand", "A known brand's glyph (56% of the tile) on a soft tint of the brand color. The glyph keeps the brand color, moved toward `text` only as far as it takes to reach 3:1 on the tint, in light and dark."], ["letters", "No brand known: 1–3 letters (38% of the tile, extra-bold) in a label-palette color hashed from the name, on its tint. Never a hand-drawn logo. Brand and letters tiles use radius `md` 12."], ["stack", "Several items in a summary line: up to 3 tiles of 22, each tucked 7 under the one before, the first on top, each on a 2px `surface` ring. No \"+N\": the count is written in the text beside the stack (\"5 clubs\"). Only items that count (active ones)."], ["logo plate", "A provider's own logo on a white plate, the same in every theme: about 1.9 : 1, radius 26% of its height, 1px `border`; letters in the brand's color when no logo is bundled. In rows it takes a box as wide as the plate (see List row)."]],
    sizes: [["22", "Stack in a summary line"], ["26 / 32", "Child rows, to-do rows"], ["28", "Select leading"], ["40 / 42", "Rows"], ["34 / 36 / 38", "Round icons in tiles, menus, callouts"]],
    states: { default: "Tinted.", pressed: "Not applicable (the row handles it).", focus: "Not applicable.", disabled: "Inherits row opacity.", loading: "Not applicable.", error: "Badge in `negative` or `danger`.", selected: "Not applicable." },
    props: [["icon", "IconName", "—", ""], ["color", "string", "colors.accent", "Usually from labelPalette"], ["size", "number", "42", ""], ["shape", "'square' | 'round'", "'square'", ""], ["badge", "IconName", "—", ""], ["badgeTone", "'positive' | 'negative' | 'warning' | 'tertiary' | 'accent'", "'accent'", ""]],
    tokens: ["labelPalette", "surface", "tint 12/20%", "badgeRing", "onSignal", "radius.md"],
    a11y: ["Decorative (`aria-hidden`) unless the badge carries state not said in text; then add it to the row's name."],
    dos: ["Pick the color by hashing the label so it stays stable.", "Check a brand glyph's contrast on its tint and move it toward the text color only as far as needed."],
    donts: ["Use translucent fills; they let decoration show through.", "Draw a brand's logo by hand: use the brand's published glyph, or letters."],
    html: `<div style="display:flex;gap:16px;align-items:center">
  <span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-1)">${I("sprout")}</span>
  <span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-3)">${I("book")}<span class="ds-icon-tile__badge" style="background:var(--ds-positive)">${I("check")}</span></span>
  <span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-6)">${I("music")}<span class="ds-icon-tile__badge" style="background:var(--ds-negative)">${I("minus")}</span></span>
  <span class="ds-icon-tile ds-icon-tile--round" style="--ds-tile-color:var(--ds-label-8)">${I("people")}</span>
  <span class="ds-icon-tile ds-icon-tile--28" style="--ds-tile-color:var(--ds-label-9)">${I("home")}</span>
  <span class="ds-icon-tile ds-icon-tile--letters" style="--ds-tile-color:var(--ds-label-5)" aria-hidden="true">NS</span>
</div>
<div class="ds-icon-stack-line" style="margin-top:16px"><span class="ds-icon-stack" aria-hidden="true"><span class="ds-icon-tile ds-icon-tile--22" style="--ds-tile-color:var(--ds-label-1)">${I("book")}</span><span class="ds-icon-tile ds-icon-tile--22" style="--ds-tile-color:var(--ds-label-6)">${I("music")}</span><span class="ds-icon-tile ds-icon-tile--22" style="--ds-tile-color:var(--ds-label-3)">${I("sprout")}</span></span><span>5 clubs</span></div>`,
    rn: `<IconTile icon="book" color={labelColor("Reading")} badge="check" badgeTone="positive" />`,
    invented: []
  },
  {
    id: "avatar",
    name: "Avatar",
    group: "Display",
    source: "src/shared/ui/avatar.tsx, src/shared/ui/ledger.tsx (CounterpartyIcon initials)",
    summary: "A round image, initial or icon that stands for a person or account.",
    use: ["The user in the app header (46).", "People in list rows (40-42)."],
    avoid: ["Things that are not people or accounts: use Icon tile."],
    anatomy: ["Circle: 46 (header), 40-42 (rows), 96 (profile)", "Photo cover, or the initial (extra-bold, ~42% of the size) in the person's color on its soft tint, or a person icon", "Picker ring: 4 padding + 2px `accent` border around the selected avatar", "In a row: top-aligned with the title, like an icon tile"],
    variants: [["photo", ""], ["initial", "First letter of the right name part (for Vietnamese names, the last word)."], ["icon", "Person or organization glyph."]],
    sizes: [["40", "rows"], ["46", "header"], ["96", "profile / picker preview"]],
    states: { default: "As the variant.", pressed: "Header avatar button: opacity 0.7.", focus: "Web: accent ring.", disabled: "Not applicable.", loading: "Soft tint without content.", error: "Fallback to initial or icon when the image fails.", selected: "Picker: accent ring." },
    props: [["name", "string", "—", "For the initial and the accessible name"], ["image", "string", "—", "URL / uri"], ["icon", "IconName", "'person'", ""], ["color", "string", "labelPalette(name)", ""], ["size", "number", "46", ""]],
    tokens: ["labelPalette", "surface", "tint", "accent", "radius.round"],
    a11y: ["`alt` = the person's name, or empty when the name is next to it."],
    dos: ["Keep accented initials whole (Ứ, Ê)."],
    donts: ["Crop faces with a square radius."],
    html: `<div style="display:flex;gap:16px;align-items:center">
  <span class="ds-avatar" style="--ds-avatar-color:var(--ds-label-1)">S</span>
  <span class="ds-avatar ds-avatar--40" style="--ds-avatar-color:var(--ds-label-4)">M</span>
  <span class="ds-avatar ds-avatar--40" style="--ds-avatar-color:var(--ds-label-6)">${I("person", 20)}</span>
  <span class="ds-avatar-ring"><span class="ds-avatar" style="--ds-avatar-color:var(--ds-label-2)">L</span></span>
</div>`,
    rn: `<Avatar name="Lan" size={46} image={photoUri} />`,
    invented: ["The 96 profile size."]
  },
  {
    id: "badge",
    name: "Badge",
    group: "Display",
    source: "src/shared/ui/navigation.tsx (unread badge), src/shared/ui/ledger.tsx (icon badge)",
    summary: "Small markers on another element: a count badge (unread) and a state badge on an icon tile.",
    use: ["Unread or pending counts on an icon button or tab.", "A state on an item's icon (done, overdue, incoming)."],
    avoid: ["Standalone labels: use Pill."],
    anatomy: ["Count badge: min 18 circle, padding 0 x 4, `highlight`, 2px `badgeRing`, digits 10 extra-bold `onHighlight`, top-right at -2; \"9+\" above 9", "State badge: 18 circle, 2px `badgeRing`, glyph 11 stroke 2.6 `onSignal` on a status color, bottom-right at -4"],
    variants: [["count", ""], ["state", ""]],
    sizes: [["default", "18"]],
    states: { default: "Visible when count > 0.", pressed: "Not applicable.", focus: "Not applicable.", disabled: "Not applicable.", loading: "Not applicable.", error: "State badge in `negative`/`danger`.", selected: "Not applicable." },
    props: [["count", "number", "—", "Count badge"], ["max", "number", "9", "Shows \"9+\" above"], ["icon", "IconName", "—", "State badge"], ["tone", "status tone", "—", "State badge"]],
    tokens: ["highlight", "onHighlight", "badgeRing", "onSignal", "status colors", "text.micro"],
    a11y: ["Add the count to the parent's name (\"Notifications, 3 unread\")."],
    dos: ["Hide the count badge at zero."],
    donts: ["Use the accent color for count badges."],
    html: `<div style="display:flex;gap:24px;align-items:center">
  <button class="ds-icon-btn ds-icon-btn--bordered" aria-label="Notifications, 3 unread">${I("bell")}<span class="ds-count-badge">3</span></button>
  <button class="ds-icon-btn ds-icon-btn--bordered" aria-label="Messages, more than 9 unread">${I("message")}<span class="ds-count-badge">9+</span></button>
  <span class="ds-icon-tile">${I("check-circle")}<span class="ds-icon-tile__badge" style="background:var(--ds-positive)">${I("check")}</span></span>
  <span class="ds-icon-tile">${I("document")}<span class="ds-icon-tile__badge" style="background:var(--ds-warning)">${I("alert")}</span></span>
</div>`,
    rn: `<IconButton icon="bell" label="Notifications, 3 unread" variant="bordered" badge={3} onPress={openInbox} />`,
    invented: []
  },
  {
    id: "tag",
    name: "Pill and tag",
    group: "Display",
    source: "src/shared/ui/layout.tsx (Pill), src/shared/ui/ledger.tsx (row Tag)",
    summary: "Read-only labels: a status pill (colored text on its soft tint) and a quieter row tag (icon + text on `surfaceSoft`).",
    use: ["Status of an item (Done, Overdue, Shared).", "Extra facts under a row title (Weekly, Upcoming)."],
    avoid: ["Anything tappable: use Chip or Pill button."],
    anatomy: ["Status pill: min height 24, round, padding 0 x 10, icon 12 + caption 11 bold, tone color on its tint", "Row tag: padding 1 x 6, round, `surfaceSoft`, 1px `border`, icon 11 in the tone color + 11 bold `subtle`", "Tag row: wrap, gap 4, 4 above"],
    variants: [["pill: positive / negative / warning / info / tertiary / neutral", ""], ["tag", ""], ["due line", "A date that gets closer, with its icon always shown (`clock` 14, or `repeat` when the item waits for the user's answer; gap 4; text 12 medium, up to 2 lines): later than 7 days, `muted`; within 7 days, icon and text in `warning`; within a day, or waiting for an answer, icon and text together become a small `warningSoft` tag (round, padding 2 × 8, bold text, aligned to the start). Under a card's summary it sits below a 1px `divider` with 12 above and below. Dates keep their year when it is not this year (\"16/11/2027\"); \"today\" and \"tomorrow\" are words."], ["state line", "A to-do row's meta that says how late it is, in words and color, no tag and no icon: past due \"3 days overdue\" in `dangerText` bold; \"Due today\" in `warning` bold; \"Due in 2 days · 17/11\" in `muted`; elsewhere \"Due on 17/11\". Sort past due first (most days late on top), then today, then soon by date."]],
    sizes: [["pill", "24"], ["tag", "~17"], ["due line", "one or two meta lines; the tag ~20"]],
    states: { default: "Static.", pressed: "Not applicable.", focus: "Not applicable.", disabled: "Not applicable.", loading: "Not applicable.", error: "Use the negative or danger tone.", selected: "Not applicable." },
    props: [["label", "string", "—", ""], ["tone", "'positive' | 'negative' | 'warning' | 'info' | 'tertiary' | 'neutral' | 'accent'", "'accent'", ""], ["icon", "IconName", "—", ""]],
    tokens: ["status colors", "tint", "surfaceSoft", "border", "subtle", "text.caption"],
    a11y: ["Plain text; never rely on its color alone."],
    dos: ["One or two words.", "Status of something with a lifecycle (a membership, a booking, a trial): active `positive`, trial `warning`, ending `negative`, paused and ended `neutral`. Take the role's own pair (`positiveSoft`, `warningSoft`, `negativeSoft`, `neutralSoft` under the role color), not a tint computed in the screen.", "Use the shared Pill: a screen-made badge drifts in height and padding."],
    donts: ["Uppercase pill text.", "Grey a status with `muted` on a tint of `muted`: it reads under 4.5:1 in light palettes; `neutral` on `neutralSoft` is the quiet pair."],
    html: `<div class="ds-stack">
<div class="ds-card ds-card--list">
  <div class="ds-row"><span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-4)">${I("book")}</span><div class="ds-row__body"><div class="ds-row__title">Book club</div><div class="ds-due ds-due--now">${I("clock", 14)}<span>Due tomorrow</span></div></div></div>
  <div class="ds-row"><span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-7)">${I("music")}</span><div class="ds-row__body"><div class="ds-row__title">Music lessons</div><div class="ds-due ds-due--soon">${I("clock", 14)}<span>Due in 5 days</span></div></div></div>
  <div class="ds-row"><span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-2)">${I("sprout")}</span><div class="ds-row__body"><div class="ds-row__title">Garden plot</div><div class="ds-due">${I("clock", 14)}<span>Due 16/11/2027</span></div></div></div>
  <div class="ds-row"><span class="ds-icon-tile" style="--ds-tile-color:var(--ds-label-9)">${I("people")}</span><div class="ds-row__body"><div class="ds-row__title">Choir</div><div class="ds-due ds-due--now">${I("repeat", 14)}<span>Choir renewed: did you sign up?</span></div></div></div>
</div>
<div style="display:flex;flex-wrap:wrap;gap:8px">
  <span class="ds-pill ds-pill--positive">${I("check")}Done</span>
  <span class="ds-pill ds-pill--negative">Overdue</span>
  <span class="ds-pill ds-pill--warning">Due soon</span>
  <span class="ds-pill ds-pill--info">In review</span>
  <span class="ds-pill ds-pill--tertiary">${I("people")}Shared</span>
  <span class="ds-pill ds-pill--neutral">Draft</span>
</div>
<div class="ds-tag-row">
  <span class="ds-tag">${I("repeat")}Weekly</span>
  <span class="ds-tag" style="--ds-tag-color:var(--ds-warning)">${I("calendar")}Upcoming</span>
  <span class="ds-tag" style="--ds-tag-color:var(--ds-subtle)">${I("lock")}Private</span>
</div>
</div>`,
    rn: `<Pill tone="positive" icon="check" label="Done" />
<Tag icon="repeat" label="Weekly" color={theme.colors.accent} />
<DueLine date={dueOn} today={today} text={dueText} />`,
    invented: []
  },
  {
    id: "progress-bar",
    name: "Progress bar",
    group: "Display",
    source: "src/shared/ui/layout.tsx (ProgressBar)",
    summary: "An 8px rounded track filled to a ratio, in a tone color.",
    use: ["Progress toward a goal or limit inside a card or row."],
    avoid: ["Exact comparisons between many items: use a chart."],
    anatomy: ["Track: height 8, round, `control`, 8 above", "Fill: same height and radius, tone color, width = ratio (0-100%)"],
    variants: [["determinate", ""], ["indeterminate", "A 35% bar sliding across (house default)."], ["goal row", "A goal with a deadline as a row: tinted Icon tile 36 (40 on its own screen, radius `md`) in the bar's tone, top-aligned, gap 12; the text column (gap 4) holds the title, the bar, then a meta line (gap 8): the count on the left (\"4 of 7 days done\", \"120 of 200 pages read\"), the time left on the right (\"3 days left\", \"Ends today\"). A 34 `close` icon button in `muted` stops it. Finished goals drop the bar: a `positive` check-circle tile with \"Completed 14/11/2026\", or a `muted` tile with \"Stopped\" / \"Not completed · ended 14/11/2026\"."], ["thin", "6 in a parent row, 4 in a child row (Threaded list)."]],
    sizes: [["default", "8"], ["thin", "6 / 4"]],
    states: { default: "Fill at the ratio, in `accent`.", pressed: "Not applicable.", focus: "Not applicable.", disabled: "Not applicable.", loading: "Indeterminate variant.", error: "Toward a limit: `warning` from 80%, `negative` over it or when the goal failed. Toward a goal (days done, pages read) it stays `accent`.", selected: "Not applicable." },
    props: [["ratio", "number (0-1)", "—", "Clamped"], ["color", "string", "colors.accent", ""], ["indeterminate", "boolean", "false", ""]],
    tokens: ["control", "accent", "status colors", "radius.round"],
    a11y: ["`role=\"progressbar\"` with `aria-valuenow/min/max`, and the figure in text nearby."],
    dos: ["Pair it with the figure (\"12 of 18\").", "Give the tile the bar's tone, so the state reads from the start of the row."],
    donts: ["Use it without a label.", "Draw a ring for the same thing: one progress shape everywhere."],
    html: `<div class="ds-card">
  <div style="display:flex;justify-content:space-between"><b>Weekly goal</b><span class="ds-figure">12 / 18</span></div>
  <div class="ds-progress" role="progressbar" aria-valuenow="67" aria-valuemin="0" aria-valuemax="100"><div class="ds-progress__bar" style="width:67%"></div></div>
  <div class="ds-progress"><div class="ds-progress__bar" style="width:100%;--ds-progress-color:var(--ds-negative)"></div></div>
  <div class="ds-progress is-indeterminate" role="progressbar" aria-label="Loading"><div class="ds-progress__bar"></div></div>
</div>
<div class="ds-card ds-card--rows">
  <div class="ds-goal"><span class="ds-icon-tile ds-icon-tile--36" style="--ds-tile-color:var(--ds-accent)">${I("book")}</span>
    <div class="ds-goal__body"><span class="ds-row__title">Read every evening</span><div class="ds-progress" role="progressbar" aria-valuenow="57" aria-valuemin="0" aria-valuemax="100"><div class="ds-progress__bar" style="width:57%"></div></div><div class="ds-goal__meta"><span>4 of 7 days done</span><span>3 days left</span></div></div></div>
  <div class="ds-goal"><span class="ds-icon-tile ds-icon-tile--36" style="--ds-tile-color:var(--ds-warning)">${I("speedometer")}</span>
    <div class="ds-goal__body"><span class="ds-row__title">Screen time under 10 hours</span><div class="ds-progress" role="progressbar" aria-valuenow="86" aria-valuemin="0" aria-valuemax="100"><div class="ds-progress__bar" style="width:86%;--ds-progress-color:var(--ds-warning)"></div></div><div class="ds-goal__meta"><span>8.6 of 10 hours used</span><span>Ends today</span></div></div></div>
</div>`,
    rn: `<ProgressBar ratio={12 / 18} color={theme.colors.accent} />`,
    invented: ["Indeterminate variant."]
  },
  {
    id: "figure",
    name: "Figure",
    group: "Display",
    source: "src/shared/ui/fitText.tsx (FitText), src/shared/ui/common.ts (figure styles), src/shared/format.ts (maskAmount, AMOUNT_MASK), src/shared/ui/ledger.tsx (Metric masked)",
    summary: "A key number: 800 weight, tabular lining numerals, tight tracking, one line. Shrinks to fit a fixed width, then switches to a compact form.",
    use: ["Counts, totals, scores, durations, prices anywhere they are scanned or compared."],
    avoid: ["Numbers inside sentences (dates, versions): plain text."],
    anatomy: ["Text: figures font (display face, weight 800), `tabular-nums lining-nums`, tracking tight", "Sizes: 14 (rows), 15 (chips), 18 (tiles), 20 (stats, inputs), 32 (feature card)", "Fit: shrink down to a floor (32→12, 18→14, 15→12), then show the compact fallback (1.5K, 2.4M)"],
    variants: [["plain", "`text`."], ["positive / negative", "Signed, in `positive` / `negative`."], ["neutral / warning", ""], ["hidden", "When the user hides values: \"••••••\" (six dots) in a neutral color (`muted` on surfaces, `onHero` on the feature card), no sign and no sign color. The line keeps its height and the fit does not shrink the mask. Counts, names and dates stay. Inside a line colored by its state (\"3 days overdue · ••••••\") the mask takes the line's color: it says the date, not the figure."], ["with unit", "A figure and its unit on one baseline: figure 18, then \"/week\" 12 medium `muted`, 2 after it."]],
    sizes: [["14 / 15 / 18 / 20 / 32", "see anatomy"]],
    states: { default: "One line.", pressed: "Not applicable.", focus: "Not applicable.", disabled: "Not applicable.", loading: "\"—\" placeholder (house default).", error: "Not applicable.", selected: "Not applicable." },
    props: [["value", "string", "—", "Already formatted"], ["compact", "string", "—", "Fallback below the floor"], ["size", "number", "14", ""], ["minSize", "number", "—", "Floor"], ["tone", "'plain' | 'positive' | 'negative' | 'neutral' | 'warning'", "'plain'", ""], ["masked", "boolean", "false", "Shows the mask"]],
    tokens: ["font display", "tracking.tight", "positive", "negative", "muted", "text sizes"],
    a11y: ["Screen readers get the full value (`aria-label`) when the compact form is shown."],
    dos: ["Write the sign whenever there is a direction.", "Hide every value on a screen together, and keep the layout still while hidden.", "Hide totals and planned figures; keep the figures of single records (list rows, a calendar day): they are what the user is checking.", "In charts, hide the figures (labels, sums, figures inside sentences) and keep the bars and percentages.", "While hidden, leave out the buttons that would explain or reveal a hidden total (a \"?\" beside it, a long press) and close their open sheets.", "Read a hidden value as \"hidden\" to screen readers, not as dots."],
    donts: ["Color without a sign; break a figure across lines.", "Leave a sign or a green/red color on a hidden value: it gives the figure away."],
    html: `<div style="display:flex;flex-direction:column;gap:8px">
  <span class="ds-figure ds-figure--hero">1,248</span>
  <span class="ds-figure ds-figure--md ds-figure--positive">+12</span>
  <span class="ds-figure ds-figure--md ds-figure--negative">-3</span>
  <span class="ds-figure" aria-label="2,431,800 views">2.4M</span>
  <span class="ds-figure-unit"><span class="ds-figure ds-figure--md">3h 20m</span><span class="ds-figure-unit__unit">/week</span></span>
</div>`,
    rn: `<FitText text={format(total)} fallback={compact(total)} size={32} minSize={12} style={styles.figure} />`,
    invented: ["Loading placeholder."]
  },
  {
    id: "show-more",
    name: "Show more",
    group: "Display",
    source: "src/shared/ui/showMore.tsx (ShowMoreList)",
    summary: "The first rows of a list, then \"Show N more\" / \"Show less\" text buttons at the bottom of the card.",
    use: ["Long lists inside a card on an overview screen."],
    avoid: ["Full list screens: render the whole list (virtualized)."],
    anatomy: ["Footer: padding 4 vertical (16 sides inside a list card)", "Note (optional): 12 medium `muted`, 4 above, about the hidden rows", "Buttons: min height 44, chevron 18 + 14 bold `accent`, gap 4; wrap with 16 between"],
    variants: [["show all", "One tap shows everything."], ["stepped", "Each tap adds N rows."]],
    sizes: [["default", "44 high buttons"]],
    states: { default: "\"Show N more\".", pressed: "Opacity 0.7.", focus: "Web: accent ring.", disabled: "Not applicable.", loading: "Not applicable.", error: "Not applicable.", selected: "Expanded: \"Show less\" appears." },
    props: [["items", "T[]", "—", ""], ["first", "number", "—", "Rows shown at first"], ["step", "number", "—", "Rows added per tap"], ["moreText", "(count) => string", "—", ""], ["note", "(hidden: T[]) => string", "—", ""], ["renderItem", "(item, index, last) => node", "—", ""]],
    tokens: ["accent", "muted", "text.body", "space.xs", "space.lg"],
    a11y: ["Buttons say how many rows they add; move focus to the first new row."],
    dos: ["Say how many will appear (\"Show 5 more\")."],
    donts: ["Hide the total count."],
    html: `<div class="ds-card ds-card--list">
  <div class="ds-row"><span class="ds-icon-tile">${I("note")}</span><span class="ds-row__body"><span class="ds-row__title">First item</span></span></div>
  <div class="ds-row"><span class="ds-icon-tile">${I("note")}</span><span class="ds-row__body"><span class="ds-row__title">Second item</span></span></div>
  <div class="ds-show-more" style="border-top:1px solid var(--ds-divider)">
    <div class="ds-show-more__note">3 more are older than a month.</div>
    <div class="ds-show-more__buttons"><button class="ds-show-more__btn">${I("chevron-down")}Show 5 more</button><button class="ds-show-more__btn">${I("chevron-up")}Show less</button></div>
  </div>
</div>`,
    rn: `<ShowMoreList items={items} first={5} step={5} moreText={(n) => \`Show \${n} more\`} renderItem={renderRow} />`,
    invented: []
  },

  // ============================ NAVIGATION ============================
  {
    id: "app-header",
    name: "App header",
    group: "Navigation",
    source: "src/shared/ui/navigation.tsx (AppHeader)",
    summary: "The header of main tabs only: avatar, a two-line greeting and bordered icon buttons, over optional decoration.",
    use: ["Top of each main tab."],
    avoid: ["Sub-pages: use Screen header."],
    anatomy: ["Bar: height 64, padding 0 x 16, gap 12", "Avatar 46 (button to the profile)", "Greeting: 12/15 semiBold `muted` over 18/22 extra-bold", "Actions: bordered Icon buttons, gap 8: an optional eye / eye-off (\"Hide values\" / \"Show values\") on tabs that show totals, notifications with a count Badge, settings", "Decoration behind, in the top-right corner"],
    variants: [["default", ""]],
    sizes: [["default", "64"]],
    states: { default: "Static.", pressed: "Avatar and actions as Icon button.", focus: "As Icon button.", disabled: "Not applicable.", loading: "Not applicable.", error: "Not applicable.", selected: "Not applicable." },
    props: [["greeting", "string", "—", "Small line"], ["title", "string", "—", "Name or screen title"], ["avatar", "ReactNode", "—", ""], ["actions", "ReactNode", "—", "Icon buttons"], ["decor", "ReactNode", "—", ""]],
    tokens: ["size.appHeader", "muted", "text", "floatingBorder", "frosted", "highlight"],
    a11y: ["`<header>` landmark; the greeting is not a heading, the screen title is (visually hidden if needed)."],
    dos: ["Keep at most three actions.", "One hide-values state for every tab with the eye: switching it on one hides the totals on all of them; it is remembered."],
    donts: ["Put search or tabs into it.", "Show the eye on a tab without totals."],
    html: `<header class="ds-app-header">
  <span class="ds-avatar" style="--ds-avatar-color:var(--ds-label-1)">S</span>
  <div class="ds-app-header__greeting"><span class="ds-app-header__small">Good morning,</span><span class="ds-app-header__name">Sam</span></div>
  <div class="ds-app-header__actions">
    <button class="ds-icon-btn ds-icon-btn--bordered" aria-label="Notifications, 3 unread">${I("bell")}<span class="ds-count-badge">3</span></button>
    <button class="ds-icon-btn ds-icon-btn--bordered" aria-label="Settings">${I("settings")}</button>
  </div>
</header>`,
    rn: `<AppHeader greeting="Good morning," title="Sam" avatar={<Avatar name="Sam" />}
  actions={<><IconButton icon="bell" label="Notifications" variant="bordered" badge={3} /><IconButton icon="settings" label="Settings" variant="bordered" /></>} />`,
    invented: []
  },
  {
    id: "screen-header",
    name: "Screen header",
    group: "Navigation",
    source: "src/shared/ui/layout.tsx (ScreenHeader)",
    summary: "The header of every sub-page: bordered back button, one-line title and subtitle, optional right slot.",
    use: ["Pages reached from another page."],
    avoid: ["Main tabs (App header) and modals (Page modal header)."],
    anatomy: ["Bar: height 60, padding 0 x 16, gap 12", "Back: bordered Icon button 42, chevron-left 20", "Title 20/26 extra-bold tight, one line; subtitle 12 medium `muted`", "Right slot: icon buttons or a spinner", "Decoration (page-header art) behind"],
    variants: [["default", ""], ["with actions", ""]],
    sizes: [["default", "60"]],
    states: { default: "Static.", pressed: "Back: opacity 0.7.", focus: "As Icon button.", disabled: "Not applicable.", loading: "Spinner (20, accent) in the right slot while the page works.", error: "Not applicable.", selected: "Not applicable." },
    props: [["title", "string", "—", ""], ["subtitle", "string", "—", ""], ["onBack", "() => void", "—", ""], ["right", "ReactNode", "—", ""]],
    tokens: ["size.secondaryHeader", "text", "muted", "floatingBorder", "frosted"],
    a11y: ["Title is the page's `h1`; back button named \"Back\"."],
    dos: ["Use the subtitle for context (\"3 lists\")."],
    donts: ["Wrap the title to two lines."],
    html: `<header class="ds-screen-header">
  <button class="ds-icon-btn ds-icon-btn--bordered" aria-label="Back">${I("chevron-left")}</button>
  <div class="ds-screen-header__titles"><h1 class="ds-screen-header__title">Lists</h1><div class="ds-screen-header__subtitle">3 lists, 24 open tasks</div></div>
  <span class="ds-spinner" style="color:var(--ds-accent)" aria-label="Syncing"></span>
</header>`,
    rn: `<ScreenHeader title="Lists" subtitle="3 lists, 24 open tasks" onBack={goBack} right={syncing ? <Spinner /> : null} />`,
    invented: []
  },
  {
    id: "section-header",
    name: "Section header",
    group: "Navigation",
    source: "src/shared/ui/layout.tsx (SectionHeader)",
    summary: "A title between groups of content on a scroll page, with an optional ornament and Pill button.",
    use: ["Splitting a long page into named sections."],
    avoid: ["Inside cards: use the card title or a field label."],
    anatomy: ["Row: gap 8, 24 above (8 for the first), 12 below", "Ornament (optional): 20 decorative glyph", "Title 18/24 extra-bold tight, up to 2 lines; subtitle 12 medium `muted`", "Action: Pill button on the right"],
    variants: [["default", ""], ["with ornament", ""], ["first", "8 above"]],
    sizes: [["default", ""]],
    states: { default: "Static.", pressed: "Action: as Pill button.", focus: "Not applicable.", disabled: "Not applicable.", loading: "Not applicable.", error: "Not applicable.", selected: "Not applicable." },
    props: [["title", "string", "—", ""], ["subtitle", "string", "—", ""], ["action", "{ icon, label, onPress }", "—", ""], ["first", "boolean", "false", ""], ["ornament", "ReactNode", "—", ""]],
    tokens: ["space.xxl", "space.md", "space.sm", "text", "muted"],
    a11y: ["Title is an `h2` in the page outline."],
    dos: ["Keep titles short nouns (\"Today\", \"Insights\")."],
    donts: ["Stack two section headers without content between them."],
    html: `<div class="ds-section-header ds-section-header--first">
  ${I("sprout", null, " ds-section-header__ornament\" style=\"color:var(--ds-accent)")}
  <div class="ds-section-header__titles"><h2 class="ds-section-header__title">Today</h2><div class="ds-section-header__subtitle">3 tasks left</div></div>
  <button class="ds-pill-btn">${I("add")}Add</button>
</div>`,
    rn: `<SectionHeader title="Today" subtitle="3 tasks left" action={{ icon: "add", label: "Add", onPress: addTask }} first />`,
    invented: []
  },
  {
    id: "tab-bar",
    name: "Tab bar",
    group: "Navigation",
    source: "src/shared/ui/navigation.tsx (TabBar)",
    summary: "A floating frosted pill of up to four tabs at the bottom, with the FAB beside it. Content scrolls underneath.",
    use: ["Apps with 2-4 top-level sections."],
    avoid: ["More than 4 sections: rethink the structure or use a More tab."],
    anatomy: ["Container: fixed bottom, padding 8 top / 16 sides / max(12, safe area) bottom, gap 12", "Pill: height 64, round, 1px `tabBarBorder`, live frosted glass, `shadow.floating`, padding 0 x 6, so every tab sits 6 inside the border on all sides", "Tab: height 50 (64 - 2 x (1 + 6)), round; icon 21 over label 11/14 bold, gap 3. Label room: the tab's width minus 8 a side (selected) or 4 a side (others)", "Widths: the selected tab is 1.5x each other tab; the others share one width. Widths follow which tab is selected, never the labels (narrow = inner / (count - 1 + 1.5); equal until the bar is measured)", "Highlight: one `tabActiveBackground` capsule that slides to the selected tab; `tabActive` icon (stroke 2.1) and label", "Long label: cut with 6 faded ends; the selected tab's label scrolls to show its end (below)", "FAB: 64 round `accent`, `add` 28 at stroke 2.4 in `onAccent`, 12 to the right; turns 45deg when its menu is open"],
    variants: [["with FAB", ""], ["without FAB", "Pill takes the full width."], ["icons only", "When any label, in a not-selected tab, would show less than 2 em between its fades (large system font), every tab shows its icon alone. Never mix icon-only and labelled tabs, and never switch between the two on a tab change."]],
    sizes: [["default", "64 bar, 50 tabs; at 360 wide with a FAB, about 79 selected and 53 others"]],
    states: { default: "Inactive tabs in `tabInactive`.", pressed: "No pressed style: the highlight moves at once on press.", focus: "Web: accent ring on the tab.", disabled: "Not applicable.", loading: "Not applicable.", error: "Not applicable.", selected: "The highlight slides over in 220ms (ease 0.4, 0, 0.2, 1); widths change at once while each icon and label slide from their old centre to the new one. An interrupted switch carries on from where it is; the first layout jumps. The bar moves first, the screen changes on the next frame." },
    props: [["tabs", "{ id, icon, label, badge? }[]", "—", "2-4"], ["current", "string", "—", ""], ["onChange", "(id) => void", "—", ""], ["fab", "{ icon, label, onPress, expanded? }", "—", ""]],
    tokens: ["tabBarBorder", "frosted", "tabActive", "tabActiveBackground", "tabInactive", "size.tabBase", "shadow.floating", "space.pageBottom"],
    a11y: ["`<nav>` with links (`aria-current=\"page\"`) on the web; in RN each tab has role `tab`, `selected` state and its label as the accessible name.", "Tabs are 50 high.", "Labels grow with the system font size up to 1.5x; past the 2 em rule the bar goes icons-only and the names stay as accessible labels.", "The FAB says what it does now: \"Open add menu\" / \"Close add menu\".", "Reduced motion: the highlight jumps and no label scrolls."],
    dos: ["Give scroll pages 112 bottom padding so the last item clears the bar.", "Long label: only the selected tab's cut label scrolls. Wait 220ms (the slide), pause 1400ms, move left to show the end at about 25 dp/s (at least 600ms a leg, ease in-out), pause 1400ms, move back; 3 times, then rest at the start. Cut labels in other tabs sit still at their start."],
    donts: ["Size tabs from their labels: a tab change would make every tab jump.", "Mix icon-only and labelled tabs in one bar."],
    html: `<div style="position:relative;height:96px;transform:translateZ(0)">
<nav class="ds-tab-bar" aria-label="Main">
  <div class="ds-tab-bar__pill">
    <a class="ds-tab" aria-current="page" href="#">${I("grid")}<span class="ds-tab__label">Home</span></a>
    <a class="ds-tab" href="#">${I("list")}<span class="ds-tab__label">Tasks</span></a>
    <a class="ds-tab" href="#">${I("people")}<span class="ds-tab__label is-cut"><span style="--ds-tab-travel:16px">Teammates</span></span></a>
    <a class="ds-tab" href="#">${I("note")}<span class="ds-tab__label">Notes</span></a>
  </div>
  <button class="ds-fab" aria-label="Open add menu">${I("add")}</button>
</nav>
</div>`,
    rn: `<TabBar current={tab} onChange={setTab} tabs={[{ id: "home", icon: "grid", label: "Home" }, { id: "tasks", icon: "list", label: "Tasks" }]}
  fab={{ icon: "add", label: "Open add menu", onPress: openMenu }} />`,
    invented: ["Web: the highlight is the selected tab's own background and the widths ease (flex-grow over 220ms) instead of one sliding capsule; the label scroll uses `--ds-tab-travel`, set from script (label width + 12 - room)."]
  }
];
