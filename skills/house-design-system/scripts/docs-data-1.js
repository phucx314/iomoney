// Component specs, part 1: Actions and Inputs. Rendered by build-docs.js into components/*.md and docs/index.html.
// `html` is both the live demo and the web code sample. `invented` lists what is not taken from the
// reference app (house defaults), so readers can tell the two apart.
const I = (n, s, extra = "") => `<svg class="ds-icon${s ? ` ds-icon--${s}` : ""}${extra}" aria-hidden="true"><use href="#ds-icon-${n}"/></svg>`;

module.exports = [
  // ============================ ACTIONS ============================
  {
    id: "button",
    name: "Button",
    group: "Actions",
    source: "src/shared/ui/buttons.tsx (PrimaryButton, SecondaryButton, DangerButton, GhostButton)",
    summary: "A pill-shaped button: icon and label centered as one group. The main way to act on a screen, a form or a dialog.",
    use: ["The primary action of an area (Save, Continue, Book).", "Paired actions in a footer: Secondary + Primary side by side.", "Destructive confirmation (Danger)."],
    avoid: ["Small inline actions next to a title: use Pill button.", "Icon-only actions: use Icon button.", "More than one primary button in the same area."],
    anatomy: ["Container: pill, min height 48, padding 0 x 16", "Icon (optional): 18, gap 8 before the label", "Label: 14/18 bold, centered, up to 2 lines"],
    variants: [["primary", "`accent` fill, `onAccent` text, `shadow.card`. One per area."], ["secondary", "`surface` fill, 1px `borderStrong`, `text` label. Cancel, Back, neutral actions."], ["danger", "`danger` fill, `onSignal` text. Delete, Remove."], ["ghost", "`accentSoft` fill, `accent` text. Low-emphasis positive actions."]],
    sizes: [["default", "min height 48, stretches to share the row (`flex: 1`)"], ["compact", "min height 38, padding 0 x 12, hugs its label, one line"], ["inline", "default height, hugs its label (`.ds-btn--inline`)"]],
    states: {
      default: "As the variant.",
      pressed: "Opacity 0.82.",
      focus: "Web keyboard focus: 3px ring of `accent` at 24% (42% dark).",
      disabled: "Opacity 0.45, not tappable.",
      loading: "Spinner (16) replaces the icon; label stays; not tappable; `aria-busy`.",
      error: "Not applicable (show errors next to the field or in a callout).",
      selected: "Not applicable (use Chip or Segmented control for selection)."
    },
    props: [["variant", "'primary' | 'secondary' | 'danger' | 'ghost'", "'primary'", "Visual emphasis"], ["label", "string", "—", "Visible text; also the accessible name"], ["icon", "IconName", "—", "Leading icon, dropped automatically when the label wraps"], ["size", "'default' | 'compact'", "'default'", "Compact = 38 high, one line"], ["disabled", "boolean", "false", ""], ["loading", "boolean", "false", "Shows a spinner, blocks presses"], ["onPress", "() => void", "—", ""]],
    tokens: ["accent", "onAccent", "surface", "borderStrong", "text", "danger", "onSignal", "accentSoft", "size.control", "radius.round", "space.lg", "space.sm", "shadow.card", "text.body"],
    a11y: ["Role `button`; the label is the name. Icon is decorative (`aria-hidden`).", "Touch target ≥ 48 high (compact 38 + surrounding gap; give it 44 hit area if used alone).", "Loading: keep focus on the button and set `aria-busy=\"true\"`."],
    dos: ["Pair Cancel (secondary) left and the action (primary) right, equal width, gap 12.", "Let long labels wrap to two lines; the icon drops out."],
    donts: ["Shrink the font to fit.", "Use danger for anything that is not destructive.", "Put two primary buttons next to each other."],
    html: `<div class="ds-btn-row">
  <button class="ds-btn ds-btn--secondary">${I("close")}<span class="ds-btn__label">Cancel</span></button>
  <button class="ds-btn ds-btn--primary">${I("save")}<span class="ds-btn__label">Save</span></button>
</div>
<div class="ds-btn-row">
  <button class="ds-btn ds-btn--ghost">${I("share")}<span class="ds-btn__label">Share</span></button>
  <button class="ds-btn ds-btn--danger">${I("trash")}<span class="ds-btn__label">Delete</span></button>
</div>
<button class="ds-btn ds-btn--secondary ds-btn--compact"><span class="ds-btn__label">Compact</span></button>`,
    statesDemo: [["Default", `<button class="ds-btn ds-btn--primary">${I("check")}<span class="ds-btn__label">Save</span></button>`], ["Pressed", `<button class="ds-btn ds-btn--primary is-pressed">${I("check")}<span class="ds-btn__label">Save</span></button>`], ["Focus", `<button class="ds-btn ds-btn--primary is-focused">${I("check")}<span class="ds-btn__label">Save</span></button>`], ["Disabled", `<button class="ds-btn ds-btn--primary" disabled>${I("check")}<span class="ds-btn__label">Save</span></button>`], ["Loading", `<button class="ds-btn ds-btn--primary is-loading" aria-busy="true"><span class="ds-spinner ds-spinner--sm"></span><span class="ds-btn__label">Saving</span></button>`]],
    rn: `<View style={{ flexDirection: "row", gap: theme.space.md }}>
  <Button variant="secondary" icon="close" label="Cancel" onPress={onCancel} />
  <Button variant="primary" icon="save" label="Save" onPress={onSave} loading={saving} />
</View>`,
    invented: ["Loading state and its spinner (the app only disables the button while busy).", "Keyboard focus ring (the app is touch-only)."]
  },
  {
    id: "icon-button",
    name: "Icon button",
    group: "Actions",
    source: "src/shared/ui/buttons.tsx (IconButton)",
    summary: "A 42px round button holding one icon. For compact, well-known actions in headers, sheets and toolbars.",
    use: ["Header actions (notifications, settings, close, back).", "Toolbar actions where the icon is universally understood."],
    avoid: ["Actions whose meaning is not obvious from the icon: use a Button with a label.", "The main action of a screen: use Button or FAB."],
    anatomy: ["Container: 42 x 42 circle", "Icon: 20, `text` color (or a given tint)", "Hit area: extends 6 beyond the circle (54 total)"],
    variants: [["soft", "`surfaceSoft` fill (default)."], ["bordered", "Frosted fill (`frosted` + blur) with 1px `floatingBorder`. Used on headers over decoration."], ["plain", "Transparent; inside toasts, chips and dense rows."]],
    sizes: [["default", "42, icon 20"], ["small", "28, icon 16 (an inline helper on a colored surface, such as the \"?\" beside the feature card's figure). Beside a field label or a section title, use the Help button (22)"]],
    states: { default: "As the variant.", pressed: "Opacity 0.7.", focus: "Web: 3px accent ring.", disabled: "Opacity 0.45.", loading: "Not applicable (swap the icon for a 16 spinner if an action runs in place).", error: "Not applicable.", selected: "Toggle buttons: `accentSoft` fill, `accent` icon, `aria-pressed=\"true\"`." },
    props: [["icon", "IconName", "—", ""], ["label", "string", "—", "Required accessible name (not shown)"], ["variant", "'soft' | 'bordered' | 'plain'", "'soft'", ""], ["size", "'default' | 'small'", "'default'", ""], ["color", "string", "colors.text", "Icon color"], ["selected", "boolean", "—", "Makes it a toggle"], ["onPress", "() => void", "—", ""]],
    tokens: ["size.iconButton", "surfaceSoft", "frosted", "floatingBorder", "text", "accentSoft", "accent", "radius.round"],
    a11y: ["Always pass a label (`aria-label`); it is the only name.", "Visible 42 + 6 hit slop on each side = 54 touch target."],
    dos: ["Use the bordered variant on headers that sit over decoration."],
    donts: ["Put text inside; use a Pill button instead."],
    html: `<div style="display:flex;gap:8px;align-items:center">
  <button class="ds-icon-btn" aria-label="Edit">${I("edit")}</button>
  <button class="ds-icon-btn ds-icon-btn--bordered" aria-label="Settings">${I("settings")}</button>
  <button class="ds-icon-btn ds-icon-btn--plain" aria-label="More">${I("more-vertical")}</button>
  <button class="ds-icon-btn ds-icon-btn--sm" aria-label="Help">${I("help")}</button>
</div>`,
    statesDemo: [["Default", `<button class="ds-icon-btn ds-icon-btn--bordered" aria-label="Settings">${I("settings")}</button>`], ["Pressed", `<button class="ds-icon-btn ds-icon-btn--bordered is-pressed" aria-label="Settings">${I("settings")}</button>`], ["Focus", `<button class="ds-icon-btn ds-icon-btn--bordered" style="box-shadow:0 0 0 3px color-mix(in srgb,var(--ds-accent) var(--ds-focus-ring-alpha),transparent)" aria-label="Settings">${I("settings")}</button>`], ["Disabled", `<button class="ds-icon-btn" disabled aria-label="Edit">${I("edit")}</button>`], ["Selected", `<button class="ds-icon-btn is-selected" aria-pressed="true" aria-label="Pin">${I("star-filled")}</button>`]],
    rn: `<IconButton icon="settings" label="Settings" variant="bordered" onPress={openSettings} />`,
    invented: ["Plain and small variants (the app draws its 28px helpers inline, not as this component; the 22px label-line buttons are the Help button).", "Selected (toggle) look."]
  },
  {
    id: "pill-button",
    name: "Pill button",
    group: "Actions",
    source: "src/shared/ui/buttons.tsx (PillButton)",
    summary: "A small rounded action, usually beside a section title (\"+ Add\", \"All\").",
    use: ["Secondary actions attached to a section or card header.", "Shortcuts that open a full list."],
    avoid: ["Form submission: use Button.", "Filtering or selecting: use Chip."],
    anatomy: ["Container: min height 32, padding 4 x 12, `accentSoft`", "Icon (optional): 15", "Label: 12/16 bold `accent`, up to 2 lines"],
    variants: [["accent", "Default tint."], ["tinted", "Any status color as the tint (text and icon), same soft background."]],
    sizes: [["default", "32 min height; vertical padding only shows when the label wraps"]],
    states: { default: "`accentSoft` with `accent` content.", pressed: "Opacity 0.75.", focus: "Web: accent ring.", disabled: "Opacity 0.45.", loading: "Not applicable.", error: "Not applicable.", selected: "Not applicable." },
    props: [["label", "string", "—", ""], ["icon", "IconName", "—", ""], ["color", "string", "colors.accent", "Tint for text and icon"], ["onPress", "() => void", "—", ""], ["accessibilityLabel", "string", "label", "When the visible word is too short alone (\"Remind\" read as \"Remind Mai Khanh\")"]],
    tokens: ["accentSoft", "accent", "radius.round", "space.md", "space.xs", "text.label"],
    a11y: ["Role `button`. Hit area extends 6 beyond the pill (44 total)."],
    dos: ["Keep the label to one or two words."],
    donts: ["Use more than one pill button per section header."],
    html: `<div style="display:flex;gap:8px">
  <button class="ds-pill-btn">${I("add")}Add</button>
  <button class="ds-pill-btn">${I("list")}All</button>
  <button class="ds-pill-btn">${I("chevron-right")}Open</button>
</div>`,
    statesDemo: [["Default", `<button class="ds-pill-btn">${I("add")}Add</button>`], ["Pressed", `<button class="ds-pill-btn is-pressed">${I("add")}Add</button>`], ["Disabled", `<button class="ds-pill-btn" disabled>${I("add")}Add</button>`]],
    rn: `<PillButton icon="add" label="Add" onPress={addItem} />`,
    invented: []
  },
  {
    id: "fab",
    name: "FAB (main action)",
    group: "Actions",
    source: "src/shared/ui/navigation.tsx (tab bar add button)",
    summary: "The 64px round accent button at the end of the tab bar. Creates the app's main object or opens the Action menu.",
    use: ["The one creation action that is needed from every main tab."],
    avoid: ["Screens without a tab bar: put a primary Button in the content or footer.", "More than one FAB on a screen."],
    anatomy: ["Container: 64 circle, `accent`, `shadow.floating`", "Icon: plus 28, stroke 2.4, `onAccent`"],
    variants: [["default", "Plus icon."], ["menu", "Toggles the Action menu; the plus turns 45° into an X while open (`aria-expanded`)."]],
    sizes: [["default", "64 (same as the tab bar height)"]],
    states: { default: "Accent circle with plus.", pressed: "Opacity 0.82.", focus: "Web: accent ring.", disabled: "Opacity 0.45.", loading: "Not applicable.", error: "Not applicable.", selected: "Open menu: icon rotated 45° (X)." },
    props: [["label", "string", "—", "Accessible name, e.g. \"Open add menu\""], ["icon", "IconName", "'add'", ""], ["expanded", "boolean", "false", "When it controls a menu"], ["onPress", "() => void", "—", ""]],
    tokens: ["size.tabBase", "accent", "onAccent", "shadow.floating", "radius.round"],
    a11y: ["Name changes with state: \"Open add menu\" / \"Close add menu\"; set `aria-expanded`."],
    dos: ["Sit it 12 to the right of the tab bar pill, same baseline."],
    donts: ["Use it for navigation."],
    html: `<div style="display:flex;gap:16px;align-items:center">
  <button class="ds-fab" aria-label="Open add menu" aria-expanded="false">${I("add")}</button>
  <button class="ds-fab" aria-label="Close add menu" aria-expanded="true">${I("add")}</button>
</div>`,
    statesDemo: [["Default", `<button class="ds-fab" aria-label="Add">${I("add")}</button>`], ["Pressed", `<button class="ds-fab is-pressed" aria-label="Add">${I("add")}</button>`], ["Open (selected)", `<button class="ds-fab is-selected" aria-label="Close">${I("add")}</button>`]],
    rn: `<Fab icon="add" label={open ? "Close add menu" : "Open add menu"} expanded={open} onPress={toggle} />`,
    invented: ["The 45° rotation as a CSS transition (the app animates the plus into an X its own way)."]
  },
  {
    id: "action-menu",
    name: "Action menu",
    group: "Actions",
    source: "src/shared/ui/addMenu.tsx",
    summary: "A compact frosted panel that grows out of the FAB's corner, one row per kind of thing to create.",
    use: ["The FAB can create several kinds of things (task, list, note)."],
    avoid: ["Long lists or settings: use a Bottom sheet.", "Contextual actions on one item: use a sheet or dialog."],
    anatomy: ["Panel: radius `lg`, hairline `floatingBorder`, `floatingSurface` (frosted), `shadow.floating`, max width 340, anchored above the FAB on the right", "Row: min height 60, padding 10 x 14, gap 12", "Row icon: 36 circle `accentSoft`, icon 19 stroke 2.1 `accent`", "Title 15/20 extra-bold, subtitle 12/16 medium `muted`", "Separator: hairline `divider`, indented to the text"],
    variants: [["default", "Icon + title + subtitle rows."]],
    sizes: [["default", "Hugs its rows, inside the page margins (16)"]],
    states: { default: "Panel shown with scale 0.7 → 1 and a 140ms fade.", pressed: "Row background `selection`.", focus: "Web: accent ring on the row.", disabled: "Row opacity 0.45.", loading: "Not applicable.", error: "Not applicable.", selected: "Not applicable." },
    props: [["items", "{ icon, title, subtitle?, onPress }[]", "—", ""], ["open", "boolean", "—", ""], ["onClose", "() => void", "—", "Tap outside or Back"]],
    tokens: ["floatingSurface", "floatingBorder", "accentSoft", "accent", "selection", "divider", "radius.lg", "shadow.floating"],
    a11y: ["Role `menu`, rows `menuitem`; focus the first row on open; Escape closes and returns focus to the FAB."],
    dos: ["Write subtitles that say what the thing is for."],
    donts: ["Put more than about five rows in it."],
    html: `<div class="ds-menu" role="menu">
  <button class="ds-menu__item" role="menuitem"><span class="ds-menu__icon">${I("check-circle")}</span><span><span class="ds-menu__title">Task</span><span class="ds-menu__subtitle">Something to get done</span></span></button>
  <button class="ds-menu__item" role="menuitem"><span class="ds-menu__icon">${I("list")}</span><span><span class="ds-menu__title">List</span><span class="ds-menu__subtitle">Group related tasks</span></span></button>
  <button class="ds-menu__item" role="menuitem"><span class="ds-menu__icon">${I("note")}</span><span><span class="ds-menu__title">Note</span><span class="ds-menu__subtitle">Write it down for later</span></span></button>
</div>`,
    rn: `<ActionMenu open={open} onClose={close} items={[
  { icon: "check-circle", title: "Task", subtitle: "Something to get done", onPress: newTask },
  { icon: "list", title: "List", subtitle: "Group related tasks", onPress: newList }
]} />`,
    invented: ["Menu/menuitem roles and keyboard behaviour (the app is touch-only)."]
  },

  // ============================ INPUTS ============================
  {
    id: "action-list",
    name: "Action list",
    group: "Actions",
    source: "src/features/**/BulkActionsToolbar.tsx (ActionOption, useSelectionStyles option / optionDanger / optionIcon), used by many item and selection sheets",
    summary: "Soft rows of actions inside a bottom sheet: a round tinted icon and a bold label, 56 high, 8 apart. The destructive one is red and stands apart at the end.",
    use: ["The actions on one item, in its detail or options sheet (Edit, Share, Pause, Delete).", "Actions on a selection (Move, Mark, Delete)."],
    avoid: ["Creating new things from the FAB: use Action menu.", "Choosing a value: use Select or Chip.", "Going to another page: use List row (nav)."],
    anatomy: [
      "List: a column, gap `space.sm` 8, a group of its own after the sheet's other content",
      "Row: min height 56, radius `lg`, padding 0 × `space.md` 12, gap 12, `surfaceSoft`",
      "Icon: 36 circle, the tone (default `accent`) mixed over the row's own fill (12% light, 20% dark), icon 19 in the tone",
      "Label: 14/20 bold `text`, up to 2 lines",
      "Trailing (optional): chevron 18 `muted` when the action opens something else; check 20 `accent` on the active option",
      "Destructive: `dangerSoft` row, icon `danger` tinted over `dangerSoft` (a deeper red, not brown), label `dangerText`; last, 8 further apart"
    ],
    variants: [["default", "Soft row, accent icon."], ["toned", "Icon in another tone (`warning` for \"Mark important\", `muted` for taking it back)."], ["destructive", "Delete, Remove: the red row, last and apart."], ["active", "The current choice among the actions: `selection` row and fill under the icon, check."], ["leading", "A logo or avatar in place of the icon (choosing an app)."]],
    sizes: [["default", "56 min, full width"]],
    states: { default: "As the variant.", pressed: "`opacity.pressed` 0.82.", focus: "Web: accent ring.", disabled: "Opacity 0.45, not tappable (an action that needs a selection).", loading: "Not applicable: the sheet closes and the action runs.", error: "Not applicable.", selected: "Active: `selection` row, check 20 `accent`." },
    props: [["icon", "IconName", "—", ""], ["text", "string", "—", ""], ["iconColor", "string", "accent (danger when destructive)", ""], ["trailing", "boolean", "false", "Chevron"], ["destructive", "boolean", "false", ""], ["active", "boolean", "false", ""], ["disabled", "boolean", "false", ""], ["leading", "ReactNode", "—", "Replaces the icon"], ["onPress", "() => void", "—", "Usually closes the sheet first"]],
    tokens: ["surfaceSoft", "accent", "danger", "dangerSoft", "dangerText", "selection", "muted", "text", "radius.lg", "radius.round", "space.sm", "space.md", "tint 12/20%"],
    a11y: ["Each row is a button named by its label; the active one is marked selected.", "Destructive actions confirm with a Dialog or offer Undo."],
    dos: ["Tint the icon circle over the row's own fill.", "Put the destructive action last, a little apart.", "Close the sheet before the action runs."],
    donts: ["Put an accent icon on a red row.", "Have more than one destructive row.", "Mix action rows and list rows in one sheet."],
    html: `<div class="ds-sheet" style="animation:none">
  <div class="ds-sheet__header"><h2 class="ds-sheet__title">Book club</h2><div class="ds-sheet__actions"><button class="ds-icon-btn" aria-label="Close">${I("close")}</button></div></div>
  <div class="ds-sheet__body">
    <div class="ds-action-list">
      <button class="ds-action"><span class="ds-action__icon">${I("edit")}</span><span class="ds-action__text">Edit</span>${I("chevron-right")}</button>
      <button class="ds-action"><span class="ds-action__icon">${I("share")}</span><span class="ds-action__text">Share with others</span>${I("chevron-right")}</button>
      <button class="ds-action" style="--ds-action-tone:var(--ds-warning)"><span class="ds-action__icon">${I("pause")}</span><span class="ds-action__text">Pause for now</span></button>
      <button class="ds-action ds-action--danger ds-action-list__apart"><span class="ds-action__icon">${I("trash")}</span><span class="ds-action__text">Delete</span></button>
    </div>
  </div>
</div>`,
    statesDemo: [["Default", `<button class="ds-action"><span class="ds-action__icon">${I("edit")}</span><span class="ds-action__text">Edit</span></button>`], ["Pressed", `<button class="ds-action is-pressed"><span class="ds-action__icon">${I("edit")}</span><span class="ds-action__text">Edit</span></button>`], ["Active", `<button class="ds-action is-active"><span class="ds-action__icon">${I("list")}</span><span class="ds-action__text">Show as list</span>${I("check")}</button>`], ["Disabled", `<button class="ds-action" disabled><span class="ds-action__icon">${I("folder")}</span><span class="ds-action__text">Move to list</span></button>`], ["Destructive", `<button class="ds-action ds-action--danger"><span class="ds-action__icon">${I("trash")}</span><span class="ds-action__text">Delete</span></button>`]],
    rn: `<ActionList>
  <ActionOption icon="edit" text="Edit" trailing onPress={edit} />
  <ActionOption icon="pause" text="Pause for now" iconColor={colors.warning} onPress={pause} />
  <ActionOption icon="trash" text="Delete" destructive onPress={remove} />
</ActionList>`,
    invented: ["Pressed look, button role and focus ring (the app's ActionOption has no pressed style and no role)."]
  },
  {
    id: "app-launcher",
    name: "App launcher row",
    group: "Actions",
    source: "src/features/**/BankAppButtons.tsx (BankAppButton, BankAppRow, BankAppPickSheet, BankAppCheckSheet), src/domain/bankApps.ts (BANK_APP_ROW_LIMIT, rememberBankApp)",
    summary: "Buttons that hand the user over to another app on the device: the two opened last, by short name, then a compact \"Other…\" that opens a pick sheet.",
    use: ["Finishing a task in another installed app (navigate, message, read), where the user has a favourite among several."],
    avoid: ["Actions inside your own app: use Button.", "A fixed list of apps that does not depend on what is installed."],
    anatomy: [
      "Row: one line, gap 8; at most two app buttons, then \"Other…\"",
      "App button: min height `size.control` 48, radius `round`, 1px `border`, `surfaceRaised`, padding 0 × `space.sm` 8; logo 18 high + 14 bold `text`, gap 8 (4 when two apps share the row); app buttons share the free width",
      "One app: \"Open <short name>\" with its logo. Two apps: short names only",
      "\"Other…\": text only, padding 0 × `space.md` 12, as wide as its text",
      "Nothing remembered: one \"Open app\" button with the `open` icon 17 in `accent`, which opens the pick sheet",
      "Pick sheet: Bottom sheet \"Open with\": rows with 16 above and below, logo 24, title 14 bold, chevron 18 `muted`, 1px `divider`; a hint 12 `muted` under the list",
      "Check sheet (long press on \"Other…\", for testing): a hint, then one block per app with 16 above and below and gap 8: head (logo 20, title 14 bold, id 12 `muted`), `label: value` lines 12/16 `muted`, and an optional switch line (12 `muted` text + Switch); dividers between blocks; a closing hint. All text selectable"
    ],
    variants: [["one app", "\"Open <name>\" with its logo."], ["two apps", "Short names, each as wide as its content."], ["none remembered", "\"Open app\" that opens the pick sheet."], ["check sheet", "Diagnostic list behind a long press, for testing on a device."]],
    sizes: [["button", "48 high"], ["logo", "18 on the row, 24 in the pick sheet, 20 in the check sheet"]],
    states: { default: "Bordered round buttons on `surfaceRaised`.", pressed: "Opacity 0.82.", focus: "Web: accent ring.", disabled: "Not applicable: the row is not shown when no known app is installed.", loading: "Not applicable.", error: "If the app cannot be opened, a Toast says so (house default).", selected: "No selected look: the app opened last moves to the front, from the row or from the sheet." },
    props: [["apps", "App[]", "—", "Known apps installed on the device"], ["recent", "string[]", "[]", "App ids opened last, latest first"], ["limit", "number", "2", "Apps on the row"], ["onOpen", "(app) => void", "—", ""], ["onRecentChange", "(ids) => void", "—", "Called with the new order after an open"]],
    tokens: ["surfaceRaised", "border", "text", "accent", "muted", "divider", "radius.round", "size.control", "space.sm", "space.xs", "space.md"],
    a11y: ["Each button is named with the full app name (\"Open Trailmap\"), even when it shows a short one.", "\"Other…\" is named \"Open another app\".", "The check sheet is a test tool: never hide a user feature behind a long press."],
    dos: ["Put the app opened last first.", "Let a long name shrink a little (to 80%) before it is cut.", "Say in the pick sheet's hint where the choice can be changed."],
    donts: ["Show more than two apps on the row: the rest go behind \"Other…\".", "Give \"Other…\" an icon: its text needs the room less than the app names do."],
    html: `<div class="ds-stack">
  <div class="ds-launch-row"><button class="ds-launch" aria-label="Open Trailmap"><svg class="ds-launch__logo" viewBox="0 0 18 18" aria-hidden="true"><rect width="18" height="18" rx="4" fill="#0F766E"/><path d="M4 13l4-8 3 5 2-3 1 6z" fill="#fff"/></svg><span class="ds-launch__text">Open Trailmap</span></button></div>
  <div class="ds-launch-row">
    <button class="ds-launch ds-launch--named" aria-label="Open Trailmap"><svg class="ds-launch__logo" viewBox="0 0 18 18" aria-hidden="true"><rect width="18" height="18" rx="4" fill="#0F766E"/><path d="M4 13l4-8 3 5 2-3 1 6z" fill="#fff"/></svg><span class="ds-launch__text">Trailmap</span></button>
    <button class="ds-launch ds-launch--named" aria-label="Open Notebird"><svg class="ds-launch__logo" viewBox="0 0 18 18" aria-hidden="true"><rect width="18" height="18" rx="4" fill="#7C3AED"/><circle cx="9" cy="9" r="4" fill="#fff"/></svg><span class="ds-launch__text">Notebird</span></button>
    <button class="ds-launch ds-launch--more" aria-label="Open another app"><span class="ds-launch__text">Other…</span></button>
  </div>
  <div class="ds-launch-row"><button class="ds-launch">${I("open")}<span class="ds-launch__text">Open app</span></button></div>
  <div class="ds-sheet" style="animation:none">
    <div class="ds-sheet__handle"></div>
    <div class="ds-sheet__header"><h3 class="ds-sheet__title">App check</h3><button class="ds-icon-btn ds-icon-btn--plain" aria-label="Close">${I("close")}</button></div>
    <div class="ds-sheet__body">
      <p class="ds-field__hint" style="margin:0">What each app on this device accepts. Nothing is sent anywhere.</p>
      <div class="ds-check-list">
        <div class="ds-check-item">
          <div class="ds-check-item__head"><svg class="ds-launch__logo" style="height:20px" viewBox="0 0 18 18" aria-hidden="true"><rect width="18" height="18" rx="4" fill="#0F766E"/><path d="M4 13l4-8 3 5 2-3 1 6z" fill="#fff"/></svg><span class="ds-row__body"><span class="ds-row__title">Trailmap</span><span class="ds-row__subtitle">com.example.trailmap</span></span></div>
          <p class="ds-check-item__lines">Start screen: ui.MainActivity
Takes a shared picture: share.ImportActivity
Takes shared text: no</p>
          <label class="ds-check-item__switch"><span>Send the picture to it when opening</span><span class="ds-switch"><input class="ds-switch__input" type="checkbox" checked><span class="ds-switch__track"></span></span></label>
        </div>
        <div class="ds-check-item">
          <div class="ds-check-item__head"><svg class="ds-launch__logo" style="height:20px" viewBox="0 0 18 18" aria-hidden="true"><rect width="18" height="18" rx="4" fill="#7C3AED"/><circle cx="9" cy="9" r="4" fill="#fff"/></svg><span class="ds-row__body"><span class="ds-row__title">Notebird</span><span class="ds-row__subtitle">com.example.notebird</span></span></div>
          <p class="ds-check-item__lines">Start screen: MainActivity
Takes a shared picture: no
Takes shared text: ShareActivity</p>
        </div>
      </div>
    </div>
  </div>
</div>`,
    statesDemo: [["Default", `<div class="ds-launch-row" style="width:100%"><button class="ds-launch"><span class="ds-launch__text">Trailmap</span></button></div>`], ["Pressed", `<div class="ds-launch-row" style="width:100%"><button class="ds-launch is-pressed"><span class="ds-launch__text">Trailmap</span></button></div>`], ["Focus", `<div class="ds-launch-row" style="width:100%"><button class="ds-launch is-focused"><span class="ds-launch__text">Trailmap</span></button></div>`]],
    rn: `<AppLauncherRow apps={installedApps} recent={recentIds} onRecentChange={saveRecent} onOpen={(app) => openApp(app)} />`,
    invented: ["Focus ring and the error toast."]
  },
  {
    id: "copy-button",
    name: "Copy button",
    group: "Actions",
    source: "src/features/**/BankQrCard.tsx (onCopyNumber, numberCopied, copyHidden), src/features/**/paymentQrInfo.ts (useCopied), src/features/**/HelpTip.tsx (LabelIconButton), src/features/**/AccountsScreen.tsx (copyNumber)",
    summary: "A small round button right after a value people paste elsewhere (a code, an ID); it shows a check for 2.5 s after copying.",
    use: ["A copyable value on a card, including cards that are also shared as an image."],
    avoid: ["Copy as the main action of a screen: use Pill button or Button with the text \"Copy ...\".", "Copying something the user cannot see."],
    anatomy: [
      "Line: the value, then the button, gap 8, centered vertically",
      "Button: 30 round, filled with the card's ink color at 20% over the card, icon `copy` 16 in the ink; 46 to tap (8 around it)",
      "After copying: icon `check` for 2.5 s, then `copy` again",
      "On a card captured as an image: hidden while capturing, keeping its place so nothing moves"
    ],
    variants: [["inline", "Round icon button after the value."], ["with text", "Pill button: `copy` \"Copy ID\", then `check` \"Copied\" for 2.5 s."], ["beside a field label", "In a form, for the value typed in a field: the Help button's 22 circle at the end of the label line (`surfaceSoft`, `copy` 14 `muted`, 44 to tap), shown only when the field has a value. The field's hint says \"Copied\" until the value changes (Label icon button)."]],
    sizes: [["default", "30 drawn, 46 to tap"], ["label line", "22 drawn, 44 to tap, no taller than the label line"]],
    states: { default: "Ink at 20% with the copy icon.", pressed: "Opacity 0.82.", focus: "Web: 2px outline in the ink color.", disabled: "While the card is captured: invisible, place kept, not tappable.", loading: "Not applicable.", error: "If copying fails, a Toast says so (house default).", selected: "Copied: check icon for 2.5 s." },
    props: [["onCopy", "() => void", "—", "Copies and starts the 2.5 s check"], ["copied", "boolean", "false", ""], ["hidden", "boolean", "false", "While the surface is captured"], ["ink", "color", "`text`", "The card's text color"]],
    tokens: ["text", "radius.round", "space.sm"],
    a11y: ["Named after what it copies (\"Copy ID\"), and the copy is announced (\"Copied\").", "On a card that is read as one image, offer the copy as an action on the card instead of a separate stop."],
    dos: ["Hide it while the card is captured, so a shared image shows no button."],
    donts: ["Put it on a card that is only drawn to be captured.", "Remove it from the layout when hiding it: the value would jump."],
    html: `<div class="ds-card">
  <span class="ds-field__label">Member ID</span>
  <div class="ds-copy-line"><span class="ds-figure" style="font:700 21px/28px var(--ds-font-mono, ui-monospace, monospace);letter-spacing:.4px">4821 0937 6612</span><button class="ds-copy" aria-label="Copy member ID">${I("copy")}</button></div>
  <div class="ds-copy-line"><span class="ds-figure" style="font:700 21px/28px var(--ds-font-mono, ui-monospace, monospace);letter-spacing:.4px">4821 0937 6612</span><button class="ds-copy" aria-label="Copied">${I("check")}</button></div>
</div>`,
    statesDemo: [["Default", `<button class="ds-copy" aria-label="Copy">${I("copy")}</button>`], ["Pressed", `<button class="ds-copy is-pressed" aria-label="Copy">${I("copy")}</button>`], ["Focus", `<button class="ds-copy is-focused" aria-label="Copy">${I("copy")}</button>`], ["Copied", `<button class="ds-copy" aria-label="Copied">${I("check")}</button>`], ["Hidden (capturing)", `<span class="ds-copy-line">ID<button class="ds-copy is-hidden" aria-hidden="true" tabindex="-1">${I("copy")}</button>|</span>`]],
    rn: `<CopyButton onCopy={() => copy(memberId)} copied={copied} hidden={capturing} ink={card.ink} />`,
    invented: ["Focus outline, error toast and the \"Copied\" announcement."]
  },
  {
    id: "help-button",
    name: "Help button",
    group: "Actions",
    source: "src/features/**/HelpTip.tsx (HelpButton, HelpNote, LabelIconButton, HELP_BUTTON, LABEL_LINE), src/shared/ui/inputs.tsx (FieldLabel, labelAction), src/shared/ui/sheets.tsx (two-line title)",
    summary: "A small \"?\" beside a field label or a section title. It opens a small bottom sheet: the title is the question, the body answers it in one short sentence.",
    use: ["A term or a figure that needs one sentence of explanation (an estimate, how a score is worked out).", "The same 22 circle holds another label-line action, such as copying the field's value (label action)."],
    avoid: ["Saying how to fill the field: that is the hint under it.", "Anything the user must read to go on: put it in the hint or a callout.", "Long help: link to a help page."],
    anatomy: [
      "Button: 22 circle `surfaceSoft`, icon `help` 14 `muted` (`accent` while its sheet is open). It takes only the label line's 16 of height (−3 above and below), so the row stays as tall as its text and the circle keeps clear of the box under the label; 44 to tap",
      "Place: at the end of a field's label line (gap 8; the label gives way first), or right after a section title or a figure's caption",
      "Help sheet: a Bottom sheet without footer. Title: the button's name, a whole question, up to 2 lines. Body: 1–2 sentences, 14/21 medium `subtle`, gap 8, 8 below",
      "Over another sheet it opens on top (as the Keypad does); close, backdrop, swipe or Back closes only the help",
      "One help at a time: opening another closes the first"
    ],
    variants: [["help", "`help` icon; opens the help sheet."], ["label action", "The same circle with another icon (`copy`) acting on the field's value; shown only when it can act (there is a value to copy). Its feedback goes in the field's hint (\"Copied\")."]],
    sizes: [["default", "22 drawn, icon 14, 44 to tap, 16 of layout height"]],
    states: { default: "`muted` icon on `surfaceSoft`.", pressed: "`opacity.pressed` 0.82.", focus: "Web: accent ring.", disabled: "Not applicable: leave the \"?\" out when there is nothing to explain.", loading: "Not applicable.", error: "Not applicable.", selected: "Open: icon `accent`, `aria-expanded=\"true\"`." },
    props: [["label", "string", "—", "The question: the button's name and the sheet's title"], ["open", "boolean", "—", "The screen keeps the open state"], ["onPress", "() => void", "—", "Toggles; closing the sheet calls it too"], ["lines", "string[]", "—", "Help sheet: the answer, one sentence each"], ["icon", "IconName", "'help'", "Label action variant"]],
    tokens: ["surfaceSoft", "muted", "accent", "subtle", "radius.round", "radius.sheet", "text.body", "space.sm"],
    a11y: ["Named after the question (\"What is the estimated time?\"), with `aria-expanded` while open.", "The sheet is a dialog labelled by its title; focus returns to the button on close.", "A 44 target from a 22 circle: 11 of hit slop on each side."],
    dos: ["Write the label as the question people would ask (\"How is this score worked out?\").", "Answer in one short sentence that says one thing, and do not repeat the field's hint.", "Show the \"?\" only when there is something to explain (an estimate, an unusual unit)."],
    donts: ["Point a bubble at the \"?\": it covers what it explains.", "Make the label line taller than the label, or let the circle touch the box under it.", "Put a help on every field."],
    demoHeight: 460,
    html: `<div style="padding:16px">
<div class="ds-card ds-stack">
  <div class="ds-field">
    <div class="ds-field__label-line"><label class="ds-field__label" for="hb-time">Estimated time (min)</label><button class="ds-help-btn" aria-label="What is the estimated time?" aria-expanded="true">${I("help")}</button></div>
    <input class="ds-input" id="hb-time" inputmode="numeric" value="45">
    <div class="ds-field__hint">About 3 hours a week.</div>
  </div>
  <div class="ds-field">
    <div class="ds-field__label-line"><label class="ds-field__label" for="hb-id">Member ID</label><button class="ds-help-btn" aria-label="Copy member ID">${I("copy")}</button></div>
    <input class="ds-input" id="hb-id" inputmode="numeric" value="4821093766">
    <div class="ds-field__hint">Copied</div>
  </div>
</div>
</div>
<div class="ds-scrim">
  <div class="ds-sheet" role="dialog" aria-modal="true" aria-labelledby="hb-t">
    <div class="ds-sheet__handle"></div>
    <div class="ds-sheet__header"><h2 class="ds-sheet__title" id="hb-t">What is the estimated time?</h2><div class="ds-sheet__actions"><button class="ds-icon-btn" aria-label="Close">${I("close")}</button></div></div>
    <div class="ds-sheet__body"><div class="ds-help-lines"><p>Worked out from your last five times; type another number if you prefer.</p></div></div>
  </div>
</div>`,
    statesDemo: [["Default", `<button class="ds-help-btn" aria-label="Help">${I("help")}</button>`], ["Pressed", `<button class="ds-help-btn is-pressed" aria-label="Help">${I("help")}</button>`], ["Open", `<button class="ds-help-btn" aria-expanded="true" aria-label="Help">${I("help")}</button>`], ["Label action", `<button class="ds-help-btn" aria-label="Copy">${I("copy")}</button>`], ["Beside a section title", `<div class="ds-section-header__title-line"><h3 class="ds-section-header__title">This month</h3><button class="ds-help-btn" aria-label="How is this month counted?">${I("help")}</button></div>`]],
    rn: `<TextField label="Estimated time (min)" value={minutes} onChange={setMinutes}
  labelAction={<HelpButton open={help} onPress={() => setHelp(!help)} label="What is the estimated time?" />} />
{help ? <HelpSheet lines={["Worked out from your last five times; type another number if you prefer."]} /> : null}`,
    invented: ["Focus ring and focus return on the web."]
  },
  {
    id: "selection-bar",
    name: "Selection bar",
    group: "Actions",
    source: "src/features/**/BulkActionsToolbar.tsx (SelectionToolbar), src/features/**/DebtsScreen.tsx (selection mode), src/shared/ui/layout.tsx (SelectedMark), src/shared/ui/buttons.tsx (DangerButton compact)",
    summary: "In selection mode, a round tinted bar takes the search box's place: close, how many are selected, and the actions that apply to them, with Delete last.",
    use: ["Acting on several items of a list at once (delete, move, mark done)."],
    avoid: ["Lists of a handful of items: an action menu per row is enough."],
    anatomy: ["Bar: in the search box's place, so the list does not move; min 52, round, `accentSoft`, padding 0 4, gap 8", "Close: 40 icon button, no fill, `close` 18 `accent`", "Count: \"3 selected\", 14 extra-bold `accent`, one line, takes the free width", "One item selected: the count gives way to its own actions (Duplicate, Edit: 42 icon buttons, `surface` fill, `accent` glyph)", "Delete: compact danger button, last: min 38, padding 0 12, round, `danger`, trash 18 + label 14/18 bold `onSignal` naming what goes (\"Delete 3 tasks\")", "Narrow bar (house rule; the reference app does not handle it, its bar is always 328 at 360): the bar never grows past its place. The count keeps its words and never shrinks; Delete's label gives way first with an ellipsis, and below 320 wide Delete shows its trash icon alone, a 40 round button that keeps its full name (\"Delete 3 tasks\") as its accessible label"],
    variants: [["several selected", "Close, count, Delete."], ["one selected", "Close, the item's own actions, Delete."]],
    sizes: [["default", "52 min"], ["narrow (< 320)", "Delete as a 40 icon button"]],
    states: { default: "Shown while at least one item is selected.", pressed: "Buttons: their own pressed look.", focus: "Web: accent ring on each button.", disabled: "Not applicable: the bar leaves when nothing is selected.", loading: "Not applicable.", error: "Not applicable.", selected: "Not applicable." },
    props: [["count", "number", "—", ""], ["onClose", "() => void", "—", "Ends selection"], ["actions", "{ icon, label, onPress }[]", "—", "Shown when exactly one is selected"], ["onDelete", "() => void", "—", ""], ["noun", "string", "—", "For the Delete label and its confirm"]],
    tokens: ["accentSoft", "accent", "surface", "danger", "onSignal", "radius.round", "space.sm"],
    a11y: ["Close is named \"End selection\"; the count is plain text read after it.", "A long press starts selection; every row also says in its name whether it is selected."],
    dos: ["Enter selection with a long press on a row; then a tap toggles a row.", "Ask before deleting, naming what goes (\"Delete 3 tasks?\") and where it goes (\"Everything goes to Trash, where you can restore it.\"); the confirm button repeats the label.", "Keep the header block (search, filters) shown while selecting."],
    donts: ["Add checkboxes to the rows: the selected row's own mark turns into a check (List row, selected).", "Let the count ellipsize (\"3 sele…\"): Delete gives way first."],
    html: `<div class="ds-stack">
  <div class="ds-selection-bar"><div class="ds-selection-bar__inner"><button class="ds-icon-btn ds-icon-btn--plain" aria-label="End selection">${I("close")}</button><span class="ds-selection-bar__count">3 selected</span><button class="ds-btn ds-btn--danger ds-btn--compact" aria-label="Delete 3 tasks">${I("trash")}<span class="ds-btn__label" aria-hidden="true">Delete 3 tasks</span></button></div></div>
  <div class="ds-selection-bar"><div class="ds-selection-bar__inner"><button class="ds-icon-btn ds-icon-btn--plain" aria-label="End selection">${I("close")}</button><span class="ds-selection-bar__count" aria-hidden="true"></span><button class="ds-icon-btn ds-icon-btn--surface" aria-label="Duplicate">${I("copy")}</button><button class="ds-icon-btn ds-icon-btn--surface" aria-label="Edit">${I("edit")}</button><button class="ds-btn ds-btn--danger ds-btn--compact" aria-label="Delete 1 task">${I("trash")}<span class="ds-btn__label" aria-hidden="true">Delete 1 task</span></button></div></div>
</div>`,
    rn: `<SelectionToolbar count={selected.size} onClose={endSelection}
  single={selected.size === 1 ? [{ icon: "copy", label: "Duplicate", onPress: duplicate }, { icon: "edit", label: "Edit", onPress: edit }] : undefined}
  onDelete={() => confirmDelete(selected)} deleteLabel={t("Delete {{count}} tasks", { count: selected.size })} />`,
    invented: ["The narrow bar rule (Delete shrinks, then icon only below 320). In the app the count can ellipsize and Delete never shrinks; at 360 it never needs to."]
  },
  {
    id: "text-field",
    name: "Text field",
    group: "Inputs",
    source: "src/shared/ui/inputs.tsx (Field, FieldLabel, useFormattedTyping, useFieldFocus, FocusFrame), src/shared/ui/common.ts (field, fieldLabel, hint, HINT_LINE), src/shared/expiryInput.ts (typeExpiryInput)",
    summary: "A label, a 48px soft input box and an optional hint or error. Single or multi-line.",
    use: ["Free text: titles, names, notes."],
    avoid: ["Choosing from a list: use Select.", "Numbers that matter: use Number field."],
    anatomy: ["Label: 12/16 bold `subtle`, `space.label` (6) above the box", "Box: min height 48, radius `lg`, 1px `border`, `surfaceSoft`", "Text: 15 medium, padding 0 x `space.inset` (14); placeholder `placeholder`", "Hint: 12/17 `muted`, 4 below; error replaces it in `dangerText`", "Label action (optional): a Help button or another 22 label-line button at the end of the label line, gap 8; the line stays as tall as the label (16) and the label gives way first. Or a text link there for managing what the field picks from: edit icon 14 + \"Manage\" 13 bold `accent`, gap 4, min 24, padding 0 8, hit slop 12; the line becomes 24 tall", "Formatting while typing (optional): the box rewrites what is typed into a fixed shape and keeps the caret after the same character"],
    variants: [["single line", "Default."], ["multiline", "Min height 112, top padding 12, text starts at the top."], ["formatted", "A short, fixed format filled in while typing. Month/year MM/YY: 1 → 1, 12 → 12/, 1226 → 12/26; 4 → 04/ (2–9 can only be a month), 13 → 01/3, 00 drops the second 0; Backspace after the slash takes the digit before it too; a paste (\"12/26\", \"1226\", \"12-2026\") becomes 12/26, and text that is no date stays as pasted, for the save to explain. Amounts: see Number field."], ["link / email", "`url` or `email` keyboard: no capital first letter, no autocorrect."]],
    sizes: [["default", "48 min height (grows with large text)"]],
    states: { default: "`surfaceSoft` box, `border` line.", pressed: "Not applicable.", focus: "Border `accent`, background mixed 6% accent (12% dark), 3px ring outside at 24% (42% dark), label turns `accent`.", disabled: "Opacity 0.45.", loading: "Not applicable.", error: "Same as focus in `danger`; label and message in `dangerText`. Error wins over focus.", selected: "Not applicable." },
    props: [["label", "string", "—", "Always visible above the box"], ["value", "string", "—", ""], ["onChange", "(text: string) => void", "—", ""], ["placeholder", "string", "—", "An example, never the label"], ["hint", "string", "—", ""], ["error", "string", "—", "Replaces the hint"], ["multiline", "boolean", "false", ""], ["keyboard", "'default' | 'numeric' | 'decimal' | 'email' | 'phone' | 'url'", "'default'", "Links and emails: no auto-capital, no autocorrect"], ["secure", "boolean", "false", "Password entry"], ["labelAction", "ReactNode", "—", "A 22 button at the end of the label line (Help button, copy), or a Manage text link"], ["inputRef", "Ref", "—", "Lets the form focus this field to show its error (the screen scrolls to it)"], ["format", "(before, after) => { text, caret }", "—", "Rewrites the text while typing (MM/YY)"], ["grouped", "boolean", "false", "Groups thousands while typing, as Number field"]],
    tokens: ["surfaceSoft", "border", "text", "subtle", "muted", "placeholder", "accent", "danger", "dangerText", "radius.lg", "size.control", "space.label", "space.inset", "space.xs", "focus ring"],
    a11y: ["`<label for>` tied to the input; hint and error via `aria-describedby`; set `aria-invalid` on error.", "Height 48 meets the touch target."],
    dos: ["Keep 12 between one field's box (or hint) and the next label.", "Use placeholders as examples (\"What needs doing?\"; \"MM/YY\" for a formatted field).", "Format while typing only where the shape is fixed (dates such as MM/YY, amounts), and keep the caret where the user is."],
    donts: ["Hide the label inside the box.", "Put the label right under the field above it.", "Let a label-line button make the label line taller or touch the box under it.", "Guess when a paste does not fit the format: leave it and say what is wrong on save."],
    html: `<div class="ds-card">
  <div class="ds-field">
    <label class="ds-field__label" for="f-title">Title</label>
    <input class="ds-input" id="f-title" placeholder="What needs doing?">
    <div class="ds-field__hint">Keep it short; add details below.</div>
  </div>
  <div class="ds-field">
    <label class="ds-field__label" for="f-notes">Notes</label>
    <textarea class="ds-textarea" id="f-notes" placeholder="Anything else to remember"></textarea>
  </div>
  <div class="ds-field">
    <div class="ds-field__label-line"><label class="ds-field__label" for="f-exp">Valid until</label><button class="ds-help-btn" aria-label="Why month and year only?" aria-expanded="false">${I("help")}</button></div>
    <input class="ds-input" id="f-exp" inputmode="numeric" placeholder="MM/YY" value="12/2">
  </div>
</div>`,
    statesDemo: [["Default", `<div class="ds-field"><label class="ds-field__label">Title</label><input class="ds-input" value="Water the plants"></div>`], ["Focus", `<div class="ds-field is-focused"><label class="ds-field__label">Title</label><input class="ds-input is-focused" value="Water the plants"></div>`], ["Error", `<div class="ds-field is-error"><label class="ds-field__label">Title</label><input class="ds-input" aria-invalid="true" value=""><div class="ds-field__error">Add a title first.</div></div>`], ["Disabled", `<div class="ds-field is-disabled"><label class="ds-field__label">Title</label><input class="ds-input" disabled value="Locked"></div>`]],
    rn: `<TextField label="Title" value={title} onChange={setTitle}
  placeholder="What needs doing?" hint="Keep it short; add details below." error={titleError} />
<TextField label="Valid until" value={expiry} onChange={setExpiry} keyboard="numeric" placeholder="MM/YY"
  format={typeExpiry} labelAction={<HelpButton open={help} onPress={toggleHelp} label="Why month and year only?" />} />`,
    invented: []
  },
  {
    id: "number-field",
    name: "Number field",
    group: "Inputs",
    source: "src/shared/ui/inputs.tsx (AmountField, useMoneyTyping, AMOUNT_ROW_HEIGHT_EXTRA, CALCULATOR_BUTTON), src/shared/moneyInput.ts (typeMoneyInput, parseMoneyInput, formatMoneyInput), src/shared/ui/calculator.tsx (trigger)",
    summary: "A 56px field for a key figure (quantity, duration, score), with an optional leading toggle (sign or unit) and a trailing tool button (e.g. open a Keypad).",
    use: ["Numbers the user will scan later and that may have a direction (+/-)."],
    avoid: ["IDs, phone numbers, codes: use Text field with a numeric keyboard."],
    anatomy: ["Label + hint as in Text field", "Box: min height 56, radius `lg`, `surfaceSoft`, 1px `border`", "Leading segment (optional): 48 wide, 1px `border` divider, holding a 36 round toggle", "Input: 20, figures style, lining numerals, padding 0 x 12", "Trailing tool (optional): 42 square, radius `md`, `accentSoft`, icon 20 `accent`; 6 from the right edge, the same as from the top and bottom ((56 − 2 − 42) ÷ 2)", "Grouping while typing: thousands marks in the user's language (1,000 / 1.000) appear as digits are typed (1 → 10 → 100 → 1,000), and the caret stays after the same digit. The grouping key does nothing; Backspace on a mark deletes the digit before it; a paste is read whole, in either mark style; a leading minus stays"],
    variants: [["plain", "Input only."], ["signed", "Leading +/- toggle: `positiveSoft`/`positive` or `negativeSoft`/`negative`, icon 20 stroke 2.6."], ["with tool", "Trailing button opens a Keypad or a picker."], ["with decimals", "Values that often have decimals (measurements, rates): the decimal mark starts the decimals (once); on a keyboard with only the grouping key, that key typed at the end starts them too."], ["in a plain field", "A secondary number (a limit, a starting count) can be a 48 Text field with `grouped`: same grouping, no toggle or tool."]],
    sizes: [["default", "56 (control + 8)"]],
    states: { default: "As Text field.", pressed: "Toggle and tool: opacity 0.82.", focus: "As Text field; the leading divider turns accent at 40%.", disabled: "Opacity 0.45; a locked sign toggle alone can be disabled.", loading: "Not applicable.", error: "As Text field.", selected: "Toggle shows the current sign." },
    props: [["label", "string", "—", ""], ["value", "string", "—", "Grouped in the user's language while typing"], ["onChange", "(text) => void", "—", ""], ["decimals", "boolean", "false", "Values that often have decimals"], ["labelAction", "ReactNode", "—", "As Text field"], ["sign", "'positive' | 'negative'", "—", "Shows the toggle"], ["onSignChange", "(sign) => void", "—", ""], ["tool", "{ icon, label, onPress }", "—", "Trailing button"], ["hint / error", "string", "—", ""]],
    tokens: ["surfaceSoft", "border", "positive", "positiveSoft", "negative", "negativeSoft", "accentSoft", "accent", "text.heading", "font display", "radius.lg", "radius.md"],
    a11y: ["Toggle has a name describing the result (\"Switch to negative\").", "Use `inputmode=\"decimal\"` on the web."],
    dos: ["Group digits while typing, in the user's language, and keep the caret after the same digit.", "Read a pasted number in either mark style (\"1.000,5\" and \"1,000.5\")."],
    donts: ["Rely on color alone for the sign: the toggle shows + or -.", "Move the caret to the end after each digit, or make the grouping key insert a mark."],
    html: `<div class="ds-card">
  <div class="ds-field">
    <label class="ds-field__label" for="f-qty">Change</label>
    <div class="ds-number-field">
      <div class="ds-number-field__lead"><button class="ds-number-field__toggle ds-number-field__toggle--negative" aria-label="Switch to positive">${I("minus")}</button></div>
      <input class="ds-number-field__input" id="f-qty" inputmode="decimal" value="1,250">
      <button class="ds-number-field__tool" aria-label="Open keypad">${I("calculator")}</button>
    </div>
    <div class="ds-field__hint">Use the sign button to switch direction.</div>
  </div>
</div>`,
    rn: `<NumberField label="Change" value={text} onChange={setText}
  sign={sign} onSignChange={setSign} tool={{ icon: "calculator", label: "Open keypad", onPress: openKeypad }} />`,
    invented: ["Generic name and the unit-toggle use (the reference app only uses it for signed values)."]
  },
  {
    id: "select",
    name: "Select",
    group: "Inputs",
    source: "src/shared/ui/inputs.tsx (SelectButton: searchable, pinned, plainSearch; MultiSelectButton), src/domain/recentCategories.ts + src/features/**/EditorModal.tsx (Recent group), src/features/**/accountLook.tsx (ADD_ACCOUNT, AccountMark, requestAddAccount)",
    summary: "A field-shaped button showing the current choice; tapping it opens a centered dropdown sheet of options.",
    use: ["One choice from 5+ options, or options with long labels or icons."],
    avoid: ["2-4 short options: use Segmented control.", "Several choices at once: use Chips."],
    anatomy: ["Label above (`space.label`, 6)", "Button: field box, padding 0 x `space.inset` (14), optional leading item (icon tile 28), value 15 semiBold, chevron-down 18 `muted`", "Dropdown: scrim `overlay`, card radius `xl`, max 72% height, `shadow.floating`", "Dropdown header: 58, title 17 extra-bold, close icon button, hairline divider", "Option: min height 50, padding 0 x 16, label 15 medium; selected = `selection` background, `accent` bold label, check 20", "Recent group (long lists): label \"Recent\" (caption 11 bold UPPERCASE `muted`, 12 above, 4 below, indented 16 like the options), up to 5 options used last, then the label \"All\" and the full list", "Search (optional): a Search field under the dropdown header, padding 0 16 8, empty and not focused each time the dropdown opens (no keyboard until the user taps it). It matches the label and the option's own value, ignoring case, accent marks and extra spaces (\"sao paulo\" finds \"São Paulo\"); every typed word must match, in any order; words of 3 letters or more match anywhere, shorter ones only at the start of a word. Pinned options stay whatever is typed. While searching the list is one flat list (no Recent group). No match: \"Nothing matches “xyz”.\" in 14 medium `muted`, padding 16, at the top of the list when only pinned options are left, or as the empty text. The dropdown stays above the keyboard", "Leading item: one box width for every option (a logo plate, an icon tile, the add icon), so the labels line up", "Add new (optional): the last option, \"Add …\" with an `add` icon tile in the same box, pinned; it opens the item's own sheet over the form and picks the new item once saved"],
    variants: [["plain", "Value only."], ["with leading", "Icon tile or avatar in front of the value."], ["with recent", "7 or more options and some history: a Recent group above All. Latest used first, only options the list offers, at most 5; they stay in All too."], ["searchable", "Any list the user fills themselves (their own groups, labels) and long lists of known names (providers, icons): a search box, plus pinned options such as \"Other\" (type a name yourself). No length threshold: the same picker always searches."], ["search and create", "A picker of the user's own things in a sheet: the search box first (8 below it, \"Search labels\"); \"Add …\" and Recent hide while searching; with no match, a hint \"Nothing matches “xyz”.\" (8 above and below) then a \"Create a new label\" action that opens the create form with the typed name filled in."], ["with add new", "Pickers of the user's own things: \"Add …\" at the end, so nobody leaves a form to create one."], ["many", "Several choices (MultiSelectButton): the button shows a short summary of the chosen ones (\"Home, Work\") or \"None\"; options get a check box; with nothing to choose, a hint says what to create first."]],
    sizes: [["default", "48 button, 50 options"]],
    states: { default: "Field box with value.", pressed: "Box darkens slightly (4% text mix).", focus: "As Text field while the dropdown is open.", disabled: "Opacity 0.45.", loading: "Chevron replaced by a 16 spinner while options load.", error: "As Text field.", selected: "Option row: `selection` background, `accent` bold, check icon." },
    props: [["label", "string", "—", ""], ["options", "T[]", "—", ""], ["value", "T", "—", ""], ["onChange", "(value: T) => void", "—", ""], ["getLabel", "(value: T) => string", "String", ""], ["leading", "(value: T, size) => ReactNode", "—", "One box width for all options"], ["placeholder", "string", "—", "Shown when nothing is chosen"], ["emptyText", "string", "'No options.'", ""], ["searchable", "boolean", "false", "A search box over the labels"], ["pinned", "T[]", "—", "Options kept while searching (\"Other\", \"Add …\")"]],
    tokens: ["surfaceSoft", "border", "muted", "overlay", "surface", "selection", "accent", "divider", "radius.lg", "radius.xl", "size.sheetHeader", "shadow.floating"],
    a11y: ["Button: `aria-haspopup=\"listbox\"`, `aria-expanded`; dropdown: role `listbox`, options `option` with `aria-selected`.", "Return focus to the button on close."],
    dos: ["Keep the dropdown title the same as the field label.", "Show Recent only when the list is long (7+) and there is history; order it by when an option was last used, not by the item's date.", "Search without accent marks or case, so people can type the way they type.", "Pick the item the user just created through \"Add …\"."],
    donts: ["Use a native select styled differently from the field.", "Give recent options their own look: same option rows, only the group label tells them apart.", "Filter away the way out: \"Other\" and \"Add …\" stay while searching.", "Send people out of a form to create the thing they want to pick."],
    html: `<div class="ds-field">
  <span class="ds-field__label" id="l-list">List</span>
  <button class="ds-select" aria-haspopup="listbox" aria-labelledby="l-list">
    <span class="ds-icon-tile ds-icon-tile--28" style="--ds-tile-color:var(--ds-label-1)">${I("home")}</span>
    <span class="ds-select__value">Home</span>${I("chevron-down")}
  </button>
</div>
<div class="ds-dropdown" role="listbox" aria-label="List">
  <div class="ds-dropdown__header"><h3 class="ds-dropdown__title">List</h3><button class="ds-icon-btn ds-icon-btn--plain" aria-label="Close">${I("close")}</button></div>
  <ul class="ds-dropdown__list">
    <li><button class="ds-option" role="option" aria-selected="true"><span class="ds-option__label">Home</span>${I("check")}</button></li>
    <li><button class="ds-option" role="option" aria-selected="false"><span class="ds-option__label">Work</span>${I("check")}</button></li>
    <li><button class="ds-option" role="option" aria-selected="false"><span class="ds-option__label">Errands</span>${I("check")}</button></li>
  </ul>
</div>
<div class="ds-dropdown" role="listbox" aria-label="Label">
  <div class="ds-dropdown__header"><h3 class="ds-dropdown__title">Label</h3><button class="ds-icon-btn ds-icon-btn--plain" aria-label="Close">${I("close")}</button></div>
  <ul class="ds-dropdown__list">
    <li class="ds-dropdown__group" role="presentation">Recent</li>
    <li><button class="ds-option" role="option" aria-selected="true"><span class="ds-icon-tile ds-icon-tile--28" style="--ds-tile-color:var(--ds-label-3)">${I("book")}</span><span class="ds-option__label">Reading</span>${I("check")}</button></li>
    <li><button class="ds-option" role="option" aria-selected="false"><span class="ds-icon-tile ds-icon-tile--28" style="--ds-tile-color:var(--ds-label-1)">${I("sprout")}</span><span class="ds-option__label">Garden</span>${I("check")}</button></li>
    <li class="ds-dropdown__group" role="presentation">All</li>
    <li><button class="ds-option" role="option" aria-selected="false"><span class="ds-icon-tile ds-icon-tile--28" style="--ds-tile-color:var(--ds-label-2)">${I("basket")}</span><span class="ds-option__label">Errands</span>${I("check")}</button></li>
    <li><button class="ds-option" role="option" aria-selected="false"><span class="ds-icon-tile ds-icon-tile--28" style="--ds-tile-color:var(--ds-label-1)">${I("sprout")}</span><span class="ds-option__label">Garden</span>${I("check")}</button></li>
    <li><button class="ds-option" role="option" aria-selected="true"><span class="ds-icon-tile ds-icon-tile--28" style="--ds-tile-color:var(--ds-label-3)">${I("book")}</span><span class="ds-option__label">Reading</span>${I("check")}</button></li>
  </ul>
</div>
<div class="ds-dropdown" role="listbox" aria-label="Library">
  <div class="ds-dropdown__header"><h3 class="ds-dropdown__title">Library</h3><button class="ds-icon-btn ds-icon-btn--plain" aria-label="Close">${I("close")}</button></div>
  <div class="ds-dropdown__search"><label class="ds-search">${I("search")}<input class="ds-search__input" value="north" aria-label="Search"></label></div>
  <ul class="ds-dropdown__list">
    <li><button class="ds-option" role="option" aria-selected="false"><span class="ds-icon-tile ds-icon-tile--28 ds-icon-tile--round" style="--ds-tile-color:var(--ds-accent)">${I("book")}</span><span class="ds-option__label">North Street Library</span>${I("check")}</button></li>
    <li><button class="ds-option" role="option" aria-selected="false"><span class="ds-icon-tile ds-icon-tile--28 ds-icon-tile--round" style="--ds-tile-color:var(--ds-accent)">${I("book")}</span><span class="ds-option__label">Northgate Reading Room</span>${I("check")}</button></li>
    <li><button class="ds-option" role="option" aria-selected="false"><span class="ds-icon-tile ds-icon-tile--28 ds-icon-tile--round" style="--ds-tile-color:var(--ds-accent)">${I("add")}</span><span class="ds-option__label">Add library</span>${I("check")}</button></li>
  </ul>
</div>`,
    statesDemo: [["Default", `<button class="ds-select"><span class="ds-select__value">Home</span>${I("chevron-down")}</button>`], ["Placeholder", `<button class="ds-select"><span class="ds-select__value is-placeholder">Choose a list</span>${I("chevron-down")}</button>`], ["Focus", `<button class="ds-select is-focused"><span class="ds-select__value">Home</span>${I("chevron-down")}</button>`], ["Loading", `<button class="ds-select" aria-busy="true"><span class="ds-select__value">Home</span><span class="ds-spinner ds-spinner--sm"></span></button>`], ["Disabled", `<button class="ds-select" disabled><span class="ds-select__value">Home</span>${I("chevron-down")}</button>`]],
    rn: `<Select label="List" options={lists} value={list} onChange={setList}
  getLabel={(l) => l.name} leading={(l) => <IconTile icon={l.icon} color={l.color} size={28} />} />`,
    invented: ["Loading state; placeholder style for an empty choice.", "Clearing the search with the field's clear button (the app's search box has one; the dropdown keeps it).", "\"Search and create\" names: the app's category sheet says \"Search categories\" / \"Create a new category\"."]
  },
  {
    id: "date-field",
    name: "Date field",
    group: "Inputs",
    source: "src/shared/ui/inputs.tsx (DateField)",
    summary: "A Select-shaped button that shows a date and opens the platform date picker.",
    use: ["Picking one date (due date, start date)."],
    avoid: ["Ranges with presets: use a Filter button that opens a sheet."],
    anatomy: ["Label above (`space.label`, 6)", "Button: field box, value 15 semiBold in the user's date format, calendar icon 18 `muted`"],
    variants: [["date", "Default."], ["time / datetime", "Same box, clock or calendar icon."]],
    sizes: [["default", "48"]],
    states: { default: "Field box with the date.", pressed: "As Select.", focus: "As Text field while the picker is open.", disabled: "Opacity 0.45.", loading: "Not applicable.", error: "As Text field (e.g. end before start).", selected: "Not applicable." },
    props: [["label", "string", "—", ""], ["value", "Date", "—", ""], ["onChange", "(date: Date) => void", "—", ""], ["mode", "'date' | 'time' | 'datetime'", "'date'", ""], ["min / max", "Date", "—", ""]],
    tokens: ["As Select"],
    a11y: ["On the web, use `<input type=\"date\">` styled as `.ds-input`, or a button that opens an accessible picker; announce the formatted date."],
    dos: ["Format with the platform and the user's language (06/12/2026, Dec 6, 2026)."],
    donts: ["Make users type dates by hand."],
    html: `<div class="ds-field">
  <span class="ds-field__label">Due date</span>
  <button class="ds-select"><span class="ds-select__value">Fri, 11 Dec 2026</span>${I("calendar")}</button>
</div>
<div class="ds-field">
  <label class="ds-field__label" for="f-date">Start (native input)</label>
  <input class="ds-input" id="f-date" type="date" value="2026-12-06">
</div>`,
    rn: `<DateField label="Due date" value={due} onChange={setDue} />`,
    invented: ["Time and datetime modes (the app only picks dates)."]
  },
  {
    id: "search-field",
    name: "Search field",
    group: "Inputs",
    source: "src/shared/ui/inputs.tsx (SearchField)",
    summary: "A fully round 46px search bar on `surface` with a soft shadow, at the top of a list.",
    use: ["Filtering a long list by text."],
    avoid: ["Inside forms: use Text field."],
    anatomy: ["Container: min height 46, radius round, 1px `border`, `surface`, `shadow.card`, padding 0 x 16, gap 8", "Search icon 18 `muted` (accent while focused)", "Input 14 medium", "Clear button: close icon 16, appears when there is text"],
    variants: [["default", ""], ["in a picker", "Under a dropdown's header (padding 0 16 8), first in a picker sheet (8 below it), or over a filter checklist (padding 8). Placeholder names what is searched (\"Search labels\"). Never focused on open."]],
    sizes: [["default", "46"]],
    states: { default: "Muted icon.", pressed: "Not applicable.", focus: "Accent border, ring and tint; icon turns accent. A list screen keeps its header block shown while the field is focused.", disabled: "Opacity 0.45.", loading: "Swap the search icon for a 16 spinner while results load.", error: "Not applicable.", selected: "Not applicable." },
    props: [["value", "string", "—", ""], ["onChange", "(text) => void", "—", ""], ["placeholder", "string", "'Search'", ""], ["onClear", "() => void", "—", ""], ["onFocusChange", "(focused) => void", "—", "Lets the screen keep its header block shown"]],
    tokens: ["surface", "border", "muted", "accent", "shadow.card", "size.search", "radius.round"],
    a11y: ["`type=\"search\"` with a label (visually hidden is fine); clear button named \"Clear search\"."],
    dos: ["Show results as the user types, after a short pause."],
    donts: ["Put a separate Search button next to it."],
    html: `<label class="ds-search">${I("search")}
  <span class="ds-sr-only">Search tasks</span>
  <input class="ds-search__input" type="search" placeholder="Search tasks" value="plants">
  <button class="ds-search__clear" aria-label="Clear search">${I("close")}</button>
</label>`,
    statesDemo: [["Default", `<label class="ds-search">${I("search")}<input class="ds-search__input" placeholder="Search tasks"></label>`], ["Focus", `<label class="ds-search is-focused">${I("search")}<input class="ds-search__input" value="pla"></label>`], ["Loading", `<label class="ds-search"><span class="ds-spinner ds-spinner--sm" style="color:var(--ds-accent)"></span><input class="ds-search__input" value="plants"></label>`]],
    rn: `<SearchField value={query} onChange={setQuery} placeholder="Search tasks" />`,
    invented: ["Loading spinner in place of the icon."]
  },
  {
    id: "checkbox",
    name: "Checkbox",
    group: "Inputs",
    source: "src/shared/ui/layout.tsx (Checkbox, CheckboxRow, SelectionMark)",
    summary: "A 24px rounded square with a label row (min height 52), and a round selection mark for multi-select lists.",
    use: ["Independent on/off options in a form.", "Selecting several rows in a list (selection mark)."],
    avoid: ["Settings that apply immediately: use Switch.", "One choice from a few: use Segmented control."],
    anatomy: ["Row: min height 52, gap 12", "Box: 24, radius 7, 2px `borderStrong`, `surface`", "Check: 16, stroke 2.6, `onAccent`", "Label 14 bold, optional hint 12/17 `muted`", "Selection mark: 22 circle, 2px `borderStrong`; selected = `accent` with a 13 check; leading a list row it is top-aligned with the title"],
    variants: [["checkbox row", "Box + label + hint."], ["selection mark", "Round, leading a list row in selection mode."]],
    sizes: [["default", "24 box / 22 mark, 52 row"]],
    states: { default: "Empty box.", pressed: "Box opacity 0.82.", focus: "Web: accent ring around the box.", disabled: "Opacity 0.45.", loading: "Not applicable.", error: "Box border `danger` (e.g. a required agreement).", selected: "`accent` fill and border, check in `onAccent`." },
    props: [["checked", "boolean", "—", ""], ["onChange", "(checked) => void", "—", ""], ["label", "string", "—", ""], ["hint", "string", "—", ""], ["disabled", "boolean", "false", ""]],
    tokens: ["accent", "onAccent", "borderStrong", "surface", "radius.xs", "muted", "danger"],
    a11y: ["Real checkbox input (visually hidden) inside the label, so the whole row toggles it.", "Row height 52 is the touch target."],
    dos: ["Word labels positively (\"Repeat this task\", not \"Don't repeat\")."],
    donts: ["Use checkboxes for actions that run immediately."],
    html: `<label class="ds-check"><input class="ds-check__input" type="checkbox" checked><span class="ds-check__box"></span>
  <span class="ds-check__text"><span class="ds-check__label">Repeat this task</span><span class="ds-check__hint">Every week on the same day.</span></span></label>
<label class="ds-check"><input class="ds-check__input" type="checkbox"><span class="ds-check__box"></span>
  <span class="ds-check__text"><span class="ds-check__label">Mark as important</span></span></label>
<label class="ds-check"><input class="ds-check__input" type="checkbox" checked><span class="ds-radio__mark"></span>
  <span class="ds-check__text"><span class="ds-check__label">Selection mark (multi-select lists)</span></span></label>`,
    statesDemo: [["Default", `<label class="ds-check"><input class="ds-check__input" type="checkbox"><span class="ds-check__box"></span><span class="ds-check__label">Option</span></label>`], ["Selected", `<label class="ds-check"><input class="ds-check__input" type="checkbox" checked><span class="ds-check__box"></span><span class="ds-check__label">Option</span></label>`], ["Focus", `<label class="ds-check is-focused"><input class="ds-check__input" type="checkbox"><span class="ds-check__box"></span><span class="ds-check__label">Option</span></label>`], ["Error", `<label class="ds-check is-error"><input class="ds-check__input" type="checkbox"><span class="ds-check__box"></span><span class="ds-check__label">Option</span></label>`], ["Disabled", `<label class="ds-check is-disabled"><input class="ds-check__input" type="checkbox" disabled><span class="ds-check__box"></span><span class="ds-check__label">Option</span></label>`]],
    rn: `<CheckboxRow checked={repeat} onChange={setRepeat} label="Repeat this task" hint="Every week on the same day." />`,
    invented: ["Error look; keyboard focus ring."]
  },
  {
    id: "switch",
    name: "Switch",
    group: "Inputs",
    source: "src/shared/ui/inputs.tsx (ToggleSwitch: the platform Switch in theme colors; Settings and the open-with-app check sheet)",
    summary: "An on/off toggle for settings that take effect at once. Colors come from the system; the shape follows the platform.",
    use: ["Settings rows (Dark mode, Notifications)."],
    avoid: ["Form options saved with a Save button: use Checkbox."],
    anatomy: ["Track: 44 x 26 round; off `controlStrong`, on `accent`", "Thumb: 20 circle with a small shadow; on `surfaceRaised`, off `muted` (a raised-surface thumb on the off track all but vanished in dark themes; `muted` stands out 4.4–7:1 against the surface)", "Placed at the end of a nav-style row, centered vertically; the row text explains the effect"],
    variants: [["default", ""]],
    sizes: [["default", "44 x 26 on the web; native platforms keep their own switch size"]],
    states: { default: "Off: `controlStrong` track, `muted` thumb.", pressed: "Track opacity 0.82.", focus: "Web: accent ring.", disabled: "Opacity 0.45.", loading: "Not applicable (apply instantly; revert with a toast on failure).", error: "Not applicable.", selected: "On: `accent` track, thumb moved right." },
    props: [["value", "boolean", "—", ""], ["onChange", "(value) => void", "—", ""], ["label", "string", "—", "Accessible name if no visible row text is linked"], ["disabled", "boolean", "false", ""]],
    tokens: ["accent", "controlStrong", "surfaceRaised"],
    a11y: ["`role=\"switch\"` with `aria-checked` (or a checkbox input with role switch); 44 min hit height."],
    dos: ["Describe the current effect under the label (\"Glass effect on bars and dialogs\")."],
    donts: ["Put a switch in a form that also has Save."],
    html: `<div class="ds-card ds-card--rows">
  <label class="ds-row ds-row--nav" style="padding-left:0;padding-right:0;background:transparent">
    <span class="ds-row__body"><span class="ds-row__title">Frosted blur</span><span class="ds-row__subtitle">Glass effect on bars and dialogs</span></span>
    <span class="ds-switch"><input class="ds-switch__input" type="checkbox" role="switch" checked><span class="ds-switch__track"></span></span>
  </label>
  <label class="ds-row ds-row--nav" style="padding-left:0;padding-right:0;background:transparent">
    <span class="ds-row__body"><span class="ds-row__title">Animations</span><span class="ds-row__subtitle">Off: everything stays still</span></span>
    <span class="ds-switch"><input class="ds-switch__input" type="checkbox" role="switch"><span class="ds-switch__track"></span></span>
  </label>
</div>`,
    statesDemo: [["Off", `<span class="ds-switch"><input class="ds-switch__input" type="checkbox" role="switch"><span class="ds-switch__track"></span></span>`], ["On", `<span class="ds-switch"><input class="ds-switch__input" type="checkbox" role="switch" checked><span class="ds-switch__track"></span></span>`], ["Focus", `<span class="ds-switch is-focused"><input class="ds-switch__input" type="checkbox" role="switch" checked><span class="ds-switch__track"></span></span>`], ["Disabled", `<span class="ds-switch is-disabled"><input class="ds-switch__input" type="checkbox" role="switch" disabled><span class="ds-switch__track"></span></span>`]],
    rn: `<Switch value={blur} onValueChange={setBlur}
  trackColor={{ false: theme.colors.controlStrong, true: theme.colors.accent }}
  thumbColor={theme.colors.surfaceRaised} ios_backgroundColor={theme.colors.controlStrong} />`,
    invented: ["The web switch size (44 x 26 track, 20 thumb) and thumb shadow; the app uses the platform switch."]
  },
  {
    id: "segmented-control",
    name: "Segmented control",
    group: "Inputs",
    source: "src/shared/ui/inputs.tsx (SegmentedControl)",
    summary: "2-4 equal segments in a round track; exactly one is active.",
    use: ["Switching between a few views or modes (Day / Week / Month).", "A required single choice with short labels."],
    avoid: ["More than 4 options or long labels: use Select or Chips."],
    anatomy: ["Title (optional): field label, `space.label` (6) above", "Track: `segmentTrack`, round, padding 4, gap 4", "Segment: equal width, min height 38, round, padding 4 x 8, 13 bold `subtle`, up to 2 lines", "Active segment: `segmentActive`, `onSegmentActive` text, `shadow.card`"],
    variants: [["default", ""]],
    sizes: [["default", "38 segments"]],
    states: { default: "Inactive segments transparent.", pressed: "Opacity 0.82.", focus: "Web: accent ring on the segment.", disabled: "Opacity 0.45 (whole control or one segment).", loading: "Not applicable.", error: "Not applicable.", selected: "`segmentActive` fill and shadow." },
    props: [["title", "string", "—", ""], ["options", "T[]", "—", ""], ["value", "T", "—", ""], ["onChange", "(value: T) => void", "—", ""], ["getLabel", "(value: T) => string", "String", ""]],
    tokens: ["segmentTrack", "segmentActive", "onSegmentActive", "subtle", "shadow.card", "radius.round", "space.label"],
    a11y: ["Role `radiogroup` with `radio` segments (`aria-checked`), or `tablist`/`tab` when it switches views; arrow keys move between segments."],
    dos: ["Keep labels to one or two words."],
    donts: ["Use it for actions."],
    html: `<div class="ds-segmented">
  <span class="ds-field__label">Show</span>
  <div class="ds-segmented__track" role="radiogroup" aria-label="Show">
    <button class="ds-segmented__item" role="radio" aria-checked="false">Day</button>
    <button class="ds-segmented__item" role="radio" aria-checked="true">Week</button>
    <button class="ds-segmented__item" role="radio" aria-checked="false">Month</button>
  </div>
</div>`,
    statesDemo: [["Default + selected", `<div class="ds-segmented__track"><button class="ds-segmented__item">Day</button><button class="ds-segmented__item is-selected">Week</button></div>`], ["Pressed", `<div class="ds-segmented__track"><button class="ds-segmented__item is-pressed">Day</button><button class="ds-segmented__item is-selected">Week</button></div>`], ["Disabled", `<div class="ds-segmented__track"><button class="ds-segmented__item" disabled>Day</button><button class="ds-segmented__item is-selected">Week</button></div>`]],
    rn: `<SegmentedControl title="Show" options={["day", "week", "month"]} value={range} onChange={setRange} getLabel={labelFor} />`,
    invented: []
  },
  {
    id: "chip",
    name: "Chip",
    group: "Inputs",
    source: "src/shared/ui/inputs.tsx (ChipGroup, ChipScroller, SuggestionChips)",
    summary: "Small round buttons in a wrapping group or on one scrolling line: choice chips pick one or many options; suggestion chips fill a field with a known value.",
    use: ["Many short options (tags, filters).", "Recent or suggested values under a field."],
    avoid: ["2-4 exclusive options: use Segmented control.", "Read-only status: use Pill (tag)."],
    anatomy: ["Group: wrap, gap 8", "Choice chip: min height 36, round, padding 0 x `space.inset` (14), 1px `border`, `surface`, 13 bold `subtle`, one line with ellipsis", "Suggestion chip: min height 34, padding 0 x 12, `accentSoft`, 13 bold `accent`, optional icon 14 (gap `space.label`, 6)", "Scrolling line (optional): one row, gap 8, no scroll bar, running to the screen's (or sheet's) edges: the container's side padding is taken back with a negative margin and given to the content, so the first chip lines up with the page and the last ends with the same room", "Suggestions above or below a field may get a hint line first (12/17 `muted`, 4 above the chips) saying where they come from (\"From your recent places:\")"],
    variants: [["choice", "Outlined; active = `segmentActive` fill and border, `onSegmentActive` text."], ["suggestion", "Soft accent; tapping fills the related field."], ["choice, scrolling", "A page's filter row (status: All, Active, Paused, Archived…): one line edge to edge; the chosen chip scrolls into view, only as far as needed and keeping the side room, also when it changes from elsewhere."], ["suggestion, scrolling", "Presets that would wrap onto three lines or more (links, templates): one line edge to edge."], ["removable", "The chosen people or items of a field, as tokens: min height 40, round, padding 0 10 0 12, `accentSoft`, name 14 bold `accent` (one line), then `close` 14 `muted` 4 after it (hit slop 4); wrap, gap 8. Tapping the token removes it, named \"Remove Mai Khanh\". When one cannot be removed, the field's hint says why, in `dangerText`."]],
    sizes: [["default", "36 (choice), 34 (suggestion); max width 100%"], ["scrolling", "Each chip hugs its label; the line is as wide as the screen"]],
    states: { default: "As the variant.", pressed: "Opacity 0.82 (`opacity.pressed`); a chosen choice chip does not dim.", focus: "Web: accent ring.", disabled: "Opacity 0.45.", loading: "Not applicable.", error: "Not applicable.", selected: "Choice chip filled with `segmentActive`." },
    props: [["options", "T[]", "—", ""], ["value", "T | T[]", "—", "One or many"], ["onChange", "(value) => void", "—", ""], ["multiple", "boolean", "false", ""], ["icon", "IconName", "—", "Suggestion chips"], ["onPick", "(value) => void", "—", "Suggestion chips"], ["scroll", "boolean", "false", "One line that scrolls sideways"], ["inset", "number", "the container's side padding", "Scrolling: how far the line reaches past the container"]],
    tokens: ["border", "surface", "subtle", "segmentActive", "onSegmentActive", "accentSoft", "accent", "radius.round", "space.inset", "space.label", "space.sm"],
    a11y: ["Choice chips: `aria-pressed` (many) or radio semantics (one). Group gets a label.", "Every chip is a button; suggestion chips are named by their text."],
    dos: ["Truncate long labels inside the chip; the icon never shrinks.", "Put a page's filter chips on one scrolling line that bleeds to the screen edges.", "Keep the chosen chip in view when it changes."],
    donts: ["Wrap chip labels onto two lines.", "Let a filter row wrap onto several lines, or stop the scrolling line at the page padding (it looks cut off)."],
    html: `<div class="ds-chip-group" role="group" aria-label="Tags">
  <button class="ds-chip" aria-pressed="true"><span class="ds-chip__label">Home</span></button>
  <button class="ds-chip" aria-pressed="false"><span class="ds-chip__label">Work</span></button>
  <button class="ds-chip" aria-pressed="false"><span class="ds-chip__label">Errands</span></button>
  <button class="ds-chip" aria-pressed="false"><span class="ds-chip__label">Someday</span></button>
</div>
<div class="ds-chip-group">
  <button class="ds-chip ds-chip--suggestion">${I("sparkles")}<span class="ds-chip__label">Water the plants</span></button>
  <button class="ds-chip ds-chip--suggestion">${I("sparkles")}<span class="ds-chip__label">Call Lan</span></button>
</div>
<div class="ds-chip-group">
  <button class="ds-chip ds-chip--token" aria-label="Remove Mai Khanh"><span class="ds-chip__label">Mai Khanh</span>${I("close")}</button>
  <button class="ds-chip ds-chip--token" aria-label="Remove Duc Anh"><span class="ds-chip__label">Duc Anh</span>${I("close")}</button>
</div>
<div class="ds-chip-scroller" role="group" aria-label="Status">
  <button class="ds-chip is-selected" aria-pressed="true"><span class="ds-chip__label">All</span></button>
  <button class="ds-chip" aria-pressed="false"><span class="ds-chip__label">Active</span></button>
  <button class="ds-chip" aria-pressed="false"><span class="ds-chip__label">Trial</span></button>
  <button class="ds-chip" aria-pressed="false"><span class="ds-chip__label">Paused</span></button>
  <button class="ds-chip" aria-pressed="false"><span class="ds-chip__label">Archived</span></button>
  <button class="ds-chip" aria-pressed="false"><span class="ds-chip__label">Ended</span></button>
</div>`,
    statesDemo: [["Default", `<button class="ds-chip"><span class="ds-chip__label">Work</span></button>`], ["Selected", `<button class="ds-chip is-selected"><span class="ds-chip__label">Work</span></button>`], ["Pressed", `<button class="ds-chip is-pressed"><span class="ds-chip__label">Work</span></button>`], ["Disabled", `<button class="ds-chip" disabled><span class="ds-chip__label">Work</span></button>`]],
    rn: `<ChoiceChips options={tags} value={selected} onChange={setSelected} multiple />
<SuggestionChips items={recent} icon="sparkles" onPick={setTitle} />
<ChipScroller options={statuses} value={status} onChange={setStatus} label={statusLabel} />
<SuggestionChips items={presets} icon="link" onPick={setLink} scroll />`,
    invented: ["Multi-select mode (the app's choice chips pick one).", "Pressed look on wrapping choice chips (the app's ChipGroup has none; its scrolling line and suggestions use 0.82)."]
  },
  {
    id: "filter-button",
    name: "Filter button",
    group: "Inputs",
    source: "src/shared/ui/inputs.tsx (FilterButton)",
    summary: "A 54px card-like button that shows a filter's name and current value, with an optional square Reset button beside it.",
    use: ["Showing and changing the active filter above a list (period, list, status)."],
    avoid: ["Plain form choices: use Select."],
    anatomy: ["Button: min height 54, radius `lg`, 1px `border`, `surface`, `shadow.card`, padding 0 x 16, gap 12", "Icon: 32 circle `accentSoft`, filter icon 16 `accent`", "Text: UPPERCASE caption label 11 `muted` over value 14 bold", "Chevron-down 18 `muted`", "Reset (only when a filter is set): 54 square, radius `lg`, `accentSoft`, icon 20, 8 to the right"],
    variants: [["default", ""], ["with reset", "Reset button visible."]],
    sizes: [["default", "54"]],
    states: { default: "As described.", pressed: "Opacity 0.82.", focus: "Web: accent ring.", disabled: "Opacity 0.45.", loading: "Not applicable.", error: "Not applicable.", selected: "A non-default filter shows Reset." },
    props: [["label", "string", "—", "UPPERCASE caption"], ["value", "string", "—", ""], ["onPress", "() => void", "—", "Opens the filter sheet"], ["onReset", "() => void", "—", "Shows the reset button"]],
    tokens: ["surface", "border", "accentSoft", "accent", "muted", "radius.lg", "shadow.card"],
    a11y: ["Name combines label and value (\"Period: This week\"); reset named \"Reset period\"."],
    dos: ["Show the full current value; truncate with an ellipsis."],
    donts: ["Hide the active filter inside a menu."],
    html: `<div class="ds-filter">
  <button class="ds-filter-btn"><span class="ds-filter-btn__icon">${I("filter")}</span>
    <span class="ds-filter-btn__text"><span class="ds-filter-btn__label">Period</span><span class="ds-filter-btn__value">This week</span></span>${I("chevron-down")}</button>
  <button class="ds-filter__reset" aria-label="Reset period">${I("filter-reset")}</button>
</div>`,
    rn: `<FilterButton label="Period" value="This week" onPress={openFilter} onReset={resetFilter} />`,
    invented: []
  },
  {
    id: "keypad",
    name: "Keypad",
    group: "Inputs",
    source: "src/shared/ui/calculator.tsx",
    summary: "A calculator-style number pad in a sheet: a display (expression and result) over a 4-column grid of keys.",
    use: ["Entering or computing a number without the system keyboard (quick sums, scores)."],
    avoid: ["Plain number entry: the Number field with the system keyboard is enough."],
    anatomy: ["Display: min height 104, radius `lg`, `surfaceSunken`, 1px `border`, padding 16, right-aligned", "Expression 15 semiBold `muted`; result 32 figures style", "Grid: 4 columns, gap 8", "Key: min height 54, radius `lg`, `surfaceSoft`, 20 bold"],
    variants: [["digit key", "`surfaceSoft`, `text`."], ["operator", "`accentSoft`, `accent`."], ["clear", "`highlightSoft`, `highlight`."], ["primary (apply)", "`accent`, `onAccent`."]],
    sizes: [["default", "keys 54 high, 4 per row"]],
    states: { default: "As the key variant.", pressed: "Opacity 0.82.", focus: "Web: accent ring.", disabled: "Opacity 0.45 (e.g. Apply with an invalid result).", loading: "Not applicable.", error: "Result in `danger` when the expression is invalid.", selected: "Not applicable." },
    props: [["value", "number", "—", "Starting value"], ["onApply", "(value: number) => void", "—", ""], ["onClose", "() => void", "—", ""]],
    tokens: ["surfaceSunken", "surfaceSoft", "accentSoft", "accent", "highlightSoft", "highlight", "onAccent", "danger", "radius.lg", "text.hero"],
    a11y: ["Keys are buttons with spoken names (\"plus\", \"clear\"); the result is a live region."],
    dos: ["Show the expression above the result."],
    donts: ["Use the highlight color for anything but Clear."],
    html: `<div class="ds-keypad">
  <div class="ds-keypad__display"><div class="ds-keypad__expression">120 + 45 × 2</div><div class="ds-keypad__result ds-figure">210</div></div>
  <div class="ds-keypad__grid">
    <button class="ds-key ds-key--clear">C</button><button class="ds-key ds-key--operator">(</button><button class="ds-key ds-key--operator">)</button><button class="ds-key ds-key--operator">÷</button>
    <button class="ds-key">7</button><button class="ds-key">8</button><button class="ds-key">9</button><button class="ds-key ds-key--operator">×</button>
    <button class="ds-key">4</button><button class="ds-key">5</button><button class="ds-key">6</button><button class="ds-key ds-key--operator">−</button>
    <button class="ds-key">1</button><button class="ds-key">2</button><button class="ds-key">3</button><button class="ds-key ds-key--operator">+</button>
    <button class="ds-key">0</button><button class="ds-key">.</button><button class="ds-key" aria-label="Delete">${I("backspace")}</button><button class="ds-key ds-key--primary" aria-label="Apply">${I("check")}</button>
  </div>
</div>`,
    rn: `<Keypad value={qty} onApply={setQty} onClose={closeKeypad} />`,
    invented: ["Exact key layout above (the app's order may differ)."]
  }
];
