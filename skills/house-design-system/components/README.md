# Components

50 components. Every page has the same parts: when to use, anatomy, variants and sizes, states, API, tokens, accessibility, do/don't, web and React Native code.

Web: include `tokens.css`, `components.css` and the icon sprite. A browsable version with live demos is `docs/index.html`.

## Actions

Things the user taps to act.

| Component | What it is |
|---|---|
| [Button](button.md) | A pill-shaped button: icon and label centered as one group. The main way to act on a screen, a form or a dialog. |
| [Icon button](icon-button.md) | A 42px round button holding one icon. For compact, well-known actions in headers, sheets and toolbars. |
| [Pill button](pill-button.md) | A small rounded action, usually beside a section title ("+ Add", "All"). |
| [FAB (main action)](fab.md) | The 64px round accent button at the end of the tab bar. Creates the app's main object or opens the Action menu. |
| [Action menu](action-menu.md) | A compact frosted panel that grows out of the FAB's corner, one row per kind of thing to create. |
| [Action list](action-list.md) | Soft rows of actions inside a bottom sheet: a round tinted icon and a bold label, 56 high, 8 apart. The destructive one is red and stands apart at the end. |
| [App launcher row](app-launcher.md) | Buttons that hand the user over to another app on the device: the two opened last, by short name, then a compact "Other…" that opens a pick sheet. |
| [Copy button](copy-button.md) | A small round button right after a value people paste elsewhere (a code, an ID); it shows a check for 2.5 s after copying. |
| [Help button](help-button.md) | A small "?" beside a field label or a section title. It opens a small bottom sheet: the title is the question, the body answers it in one short sentence. |
| [Selection bar](selection-bar.md) | In selection mode, a round tinted bar takes the search box's place: close, how many are selected, and the actions that apply to them, with Delete last. |

## Inputs

Controls that take or change a value.

| Component | What it is |
|---|---|
| [Text field](text-field.md) | A label, a 48px soft input box and an optional hint or error. Single or multi-line. |
| [Number field](number-field.md) | A 56px field for a key figure (quantity, duration, score), with an optional leading toggle (sign or unit) and a trailing tool button (e.g. open a Keypad). |
| [Select](select.md) | A field-shaped button showing the current choice; tapping it opens a centered dropdown sheet of options. |
| [Date field](date-field.md) | A Select-shaped button that shows a date and opens the platform date picker. |
| [Search field](search-field.md) | A fully round 46px search bar on `surface` with a soft shadow, at the top of a list. |
| [Checkbox](checkbox.md) | A 24px rounded square with a label row (min height 52), and a round selection mark for multi-select lists. |
| [Switch](switch.md) | An on/off toggle for settings that take effect at once. Colors come from the system; the shape follows the platform. |
| [Segmented control](segmented-control.md) | 2-4 equal segments in a round track; exactly one is active. |
| [Chip](chip.md) | Small round buttons in a wrapping group or on one scrolling line: choice chips pick one or many options; suggestion chips fill a field with a known value. |
| [Filter button](filter-button.md) | A 54px card-like button that shows a filter's name and current value, with an optional square Reset button beside it. |
| [Keypad](keypad.md) | A calculator-style number pad in a sheet: a display (expression and result) over a 4-column grid of keys. |

## Display

Surfaces and pieces that show content.

| Component | What it is |
|---|---|
| [Card](card.md) | The basic surface: solid `surface`, radius 20, hairline border, faint tinted shadow. Groups related content. |
| [Feature card](feature-card.md) | The one gradient surface: the headline figure of a main screen with a filter chip, two sub-figures and a footnote; or, in calendar mode, a month of its own with three filter chips over a month calendar. |
| [Month calendar](month-calendar.md) | A month as a Monday-first grid: each day shows its number and a compact signed amount, tinted green when it gained and red when it lost, stronger by its rank among the month's days of that sign. |
| [Medal](medal.md) | An earned achievement: a round medal in a fixed bronze, silver or gold, holding the glyph of what was achieved, with its tier and how it was earned under it. |
| [Tile](tile.md) | Small figure blocks: Tiles (two per row, on `surface`) and Stat tiles (three per row, on `surfaceSoft`). |
| [List row](list-row.md) | The row of every list: leading icon tile, a title that may wrap, a meta line, and a trailing figure, status or chevron. |
| [Threaded list](threaded-list.md) | A parent row that opens in place onto its child rows, joined by a thin tree line: a spine down from the parent's mark and a rounded elbow into each child. |
| [Icon tile](icon-tile.md) | A rounded square (or circle) tinted with a solid soft mix of a color, holding a glyph in that color, with an optional state badge. |
| [Avatar](avatar.md) | A round image, initial or icon that stands for a person or account. |
| [Badge](badge.md) | Small markers on another element: a count badge (unread) and a state badge on an icon tile. |
| [Pill and tag](tag.md) | Read-only labels: a status pill (colored text on its soft tint) and a quieter row tag (icon + text on `surfaceSoft`). |
| [Progress bar](progress-bar.md) | An 8px rounded track filled to a ratio, in a tone color. |
| [Figure](figure.md) | A key number: 800 weight, tabular lining numerals, tight tracking, one line. Shrinks to fit a fixed width, then switches to a compact form. |
| [Show more](show-more.md) | The first rows of a list, then "Show N more" / "Show less" text buttons at the bottom of the card. |

## Navigation

Headers and moving between places.

| Component | What it is |
|---|---|
| [App header](app-header.md) | The header of main tabs only: avatar, a two-line greeting and bordered icon buttons, over optional decoration. |
| [Screen header](screen-header.md) | The header of every sub-page: bordered back button, one-line title and subtitle, optional right slot. |
| [Section header](section-header.md) | A title between groups of content on a scroll page, with an optional ornament and Pill button. |
| [Tab bar](tab-bar.md) | A floating frosted pill of up to four tabs at the bottom, with the FAB beside it. Content scrolls underneath. |

## Feedback

Telling the user what happened or is happening.

| Component | What it is |
|---|---|
| [Empty state](empty-state.md) | A centered small illustration, a title saying what is missing and one line saying how to fill it, with an optional action. |
| [Toast](toast.md) | A short accent message above the tab bar with an Undo action, gone after about 5 seconds. |
| [Callout](callout.md) | A tinted card with a round icon, a title and a sentence: tips, warnings and insights inside a page. |
| [Hint note](hint-note.md) | A hint with a small icon in front. The icon sits centred on the hint's first line and stays there when the text wraps. |
| [Spinner](spinner.md) | An indeterminate circular indicator for short waits, in the accent color. |

## Overlays

Layers above the page.

| Component | What it is |
|---|---|
| [Bottom sheet](bottom-sheet.md) | A panel that slides up from the bottom for short tasks: pick, filter, edit a few fields. Drag the handle down or tap outside to close. |
| [Page modal](page-modal.md) | A full-screen modal for create/edit forms: big title, close button, scrolling cards, sticky Cancel + Save footer. |
| [Dialog](dialog.md) | A centered card asking for one decision, with an icon, a question, the consequence and two buttons. |
| [Frosted surface and scrim](frosted-surface.md) | Glass for floating chrome (tab bar, header buttons, feature-card chips) and the scrims behind overlays. |

## Layout

Page and form structure.

| Component | What it is |
|---|---|
| [Screen](screen.md) | A scrolling page body: 16 side padding, 12 on top, 112 at the bottom for the floating tab bar, sections with headers. |
| [Form](form.md) | The fixed rhythm for every form: fields grouped in cards, label `space.label` (6) above control, `space.md` (12) between fields, 16 between cards, sticky Cancel + action. |

## House defaults (not from the reference app)

Each page lists these under "Not from the reference app". In short:

- **Button:** Loading state and its spinner (the app only disables the button while busy). Keyboard focus ring (the app is touch-only).
- **Icon button:** Plain and small variants (the app draws its 28px helpers inline, not as this component; the 22px label-line buttons are the Help button). Selected (toggle) look.
- **FAB (main action):** The 45° rotation as a CSS transition (the app animates the plus into an X its own way).
- **Action menu:** Menu/menuitem roles and keyboard behaviour (the app is touch-only).
- **Action list:** Pressed look, button role and focus ring (the app's ActionOption has no pressed style and no role).
- **App launcher row:** Focus ring and the error toast.
- **Copy button:** Focus outline, error toast and the "Copied" announcement.
- **Help button:** Focus ring and focus return on the web.
- **Selection bar:** The narrow bar rule (Delete shrinks, then icon only below 320). In the app the count can ellipsize and Delete never shrinks; at 360 it never needs to.
- **Number field:** Generic name and the unit-toggle use (the reference app only uses it for signed values).
- **Select:** Loading state; placeholder style for an empty choice. Clearing the search with the field's clear button (the app's search box has one; the dropdown keeps it). "Search and create" names: the app's category sheet says "Search categories" / "Create a new category".
- **Date field:** Time and datetime modes (the app only picks dates).
- **Search field:** Loading spinner in place of the icon.
- **Checkbox:** Error look; keyboard focus ring.
- **Switch:** The web switch size (44 x 26 track, 20 thumb) and thumb shadow; the app uses the platform switch.
- **Chip:** Multi-select mode (the app's choice chips pick one). Pressed look on wrapping choice chips (the app's ChipGroup has none; its scrolling line and suggestions use 0.82).
- **Keypad:** Exact key layout above (the app's order may differ).
- **Card:** The soft and tinted variant names (the app uses them without naming them).
- **Feature card:** Focus and loading looks.
- **Month calendar:** The card variant. Focus outline, loading and error behaviour.
- **Medal:** The web variables `--ds-metal-bronze/silver/gold` (the app keeps the metals in one table in code).
- **Tile:** Loading and selected looks.
- **List row:** Equal 16 padding on all sides with no min-height (the reference app uses 12 top/bottom, 16 sides and a 76 min height, so its rows get 17 or 12 on top and bottom against 16 at the sides).
- **Threaded list:** Web: the line is drawn with borders on each item, not measured SVG paths.
- **Avatar:** The 96 profile size.
- **Progress bar:** Indeterminate variant.
- **Figure:** Loading placeholder.
- **Tab bar:** Web: the highlight is the selected tab's own background and the widths ease (flex-grow over 220ms) instead of one sliding capsule; the label scroll uses `--ds-tab-travel`, set from script (label width + 12 - room).
- **Empty state:** Compact icon variant; the sample art (the app draws theme art).
- **Toast:** Danger variant and Retry action (the app only has the Undo toast).
- **Spinner:** The CSS spinner's look (the app uses the platform indicator).
- **Screen:** Web max column width (~560).
