// Component specs, part 3: Feedback, Overlays and Layout.
// `demoHeight` gives overlay demos a fixed frame; the docs frame has a transform, so position:fixed
// children stay inside it.
const I = (n, s, extra = "") => `<svg class="ds-icon${s ? ` ds-icon--${s}` : ""}${extra}" aria-hidden="true"><use href="#ds-icon-${n}"/></svg>`;

module.exports = [
  // ============================ FEEDBACK ============================
  {
    id: "empty-state",
    name: "Empty state",
    group: "Feedback",
    source: "src/shared/ui/layout.tsx (EmptyState)",
    summary: "A centered small illustration, a title saying what is missing and one line saying how to fill it, with an optional action.",
    use: ["A list, search or section with nothing to show."],
    avoid: ["Errors: say what failed (Callout or toast)."],
    anatomy: ["Column: centered, padding 20 x 16, gap 4", "Art: 120, from the product's domain (or a simple icon in a soft circle)", "Title: 15 bold `text`, 8 below the art", "Text: 13/18 `muted`, max width 260", "Action (optional): Button or Pill button, 12 below"],
    variants: [["with art", ""], ["compact", "Icon in a 64 soft circle instead of art (house default)."]],
    sizes: [["default", "art 120"]],
    states: { default: "Static.", pressed: "Not applicable.", focus: "Not applicable.", disabled: "Not applicable.", loading: "Show a Spinner instead until data is known; never flash the empty state.", error: "Use a Callout with a retry button instead.", selected: "Not applicable." },
    props: [["title", "string", "—", ""], ["text", "string", "—", ""], ["art", "ReactNode", "—", ""], ["action", "{ label, icon?, onPress }", "—", ""]],
    tokens: ["text", "muted", "text.bodyLarge", "space.xl", "space.lg"],
    a11y: ["Art is decorative; the title is plain text (or a heading inside a section)."],
    dos: ["Tell the user the next step (\"Add one above, or import a list.\")."],
    donts: ["Blame the user or use jokes about failure."],
    html: `<div class="ds-card">
  <div class="ds-empty">
    <svg class="ds-empty__art" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" fill="var(--ds-accent-soft)"/><rect x="38" y="30" width="44" height="58" rx="8" fill="var(--ds-surface)" stroke="var(--ds-accent)" stroke-width="2.4"/><path d="M48 48h24M48 60h24M48 72h14" stroke="var(--ds-accent)" stroke-width="2.4" stroke-linecap="round"/><circle cx="86" cy="34" r="6" fill="var(--ds-highlight)"/></svg>
    <div class="ds-empty__title">No tasks yet.</div>
    <div class="ds-empty__text">Add one above, or import a list you already have.</div>
    <div class="ds-empty__action"><button class="ds-pill-btn">${I("add")}Add a task</button></div>
  </div>
</div>`,
    rn: `<EmptyState art={<ListArt size={120} />} title="No tasks yet." text="Add one above, or import a list you already have."
  action={{ label: "Add a task", icon: "add", onPress: addTask }} />`,
    invented: ["Compact icon variant; the sample art (the app draws theme art)."]
  },
  {
    id: "toast",
    name: "Toast",
    group: "Feedback",
    source: "src/shared/ui/undoToast.tsx (UndoToast), src/application/undoNotice.ts (makeShowUndo: toast + notification)",
    summary: "A short accent message above the tab bar with an Undo action, gone after about 5 seconds.",
    use: ["Confirming something that just happened and can be undone (deleted, archived, moved)."],
    avoid: ["Errors that need a decision: use Dialog.", "Information that must stay: use Callout."],
    anatomy: ["Bar: left/right 16, above the tab bar, min height 52, radius `lg`, padding 8 x 12, gap 8, `accent`, `shadow.raised`", "Icon: check-circle 18 `onAccent`", "Message: 14 semiBold `onAccent`, up to 2 lines", "Action: undo icon 16 + 14 extra-bold, padding 4 x 8, hit area +8", "Also kept: the same message goes to the notification list (the bell), linked to the item when there is one, so it can be found after the toast is gone; an undo writes its own \"… undone\" notice"],
    variants: [["success / undo", "`accent`."], ["danger", "`danger` background for failures (house default)."]],
    sizes: [["default", "52 min"]],
    states: { default: "Fades in over 160ms; hides after 5s.", pressed: "Action opacity 0.7.", focus: "Web: ring on the action.", disabled: "Not applicable.", loading: "Not applicable.", error: "Danger variant.", selected: "Not applicable." },
    props: [["message", "string", "—", ""], ["actionLabel", "string", "'Undo'", ""], ["onAction", "() => void", "—", ""], ["duration", "number (ms)", "5000", ""], ["tone", "'accent' | 'danger'", "'accent'", ""]],
    tokens: ["accent", "onAccent", "danger", "onSignal", "radius.lg", "shadow.raised", "size.tabBase"],
    a11y: ["Polite live region (`role=\"status\"`); keep it up while focused or hovered; the action must also be reachable some other way for slow users."],
    dos: ["Write what happened in past tense (\"Task deleted\").", "Send every undo toast through one helper that also writes the notification, so none is missed."],
    donts: ["Stack several toasts; replace the old one.", "Let the only trace of a change be a toast that disappears."],
    demoHeight: 140,
    html: `<div class="ds-toast" role="status" style="bottom:72px">${I("check-circle")}<span class="ds-toast__message">Task deleted</span><button class="ds-toast__action">${I("undo")}Undo</button></div>
<div class="ds-toast ds-toast--danger" role="status" style="bottom:12px">${I("warning")}<span class="ds-toast__message">Cannot save this task</span><button class="ds-toast__action">Retry</button></div>`,
    rn: `<Toast message="Task deleted" actionLabel="Undo" onAction={restore} />`,
    invented: ["Danger variant and Retry action (the app only has the Undo toast)."]
  },
  {
    id: "callout",
    name: "Callout",
    group: "Feedback",
    source: "src/shared/ui/layout.tsx (SignalCard, onPress: chevron, accessibilityLabel, PRESSED_OPACITY)",
    summary: "A tinted card with a round icon, a title and a sentence: tips, warnings and insights inside a page.",
    use: ["Something the user should notice on this page (a warning, a tip, a status that needs attention)."],
    avoid: ["Transient confirmations: use Toast.", "Blocking decisions: use Dialog."],
    anatomy: ["Card: radius `card`, padding 16, gap 12, solid tint of the tone (0.75x tint) with a 1px border (2x tint)", "Icon: 38 circle, a stronger tint, icon 20 in the tone", "Title 15/20 extra-bold `text`; text 13/18 `subtle`, 2 above"],
    variants: [["info / positive / negative / warning / danger / tertiary / accent", "Tone sets icon, background and border."], ["needs an answer", "A tappable warning callout for something waiting on the user (a request or a change to confirm): a trailing chevron 18 in `muted`, centered; the tap opens the sheet that settles it. Several waiting items make one callout with a count (\"3 requests to review\") that opens the list, never one callout each. Inside a summary card the same rule takes the card's due line instead of a callout: one waiting item opens that item's sheet, several say \"3 items to check\" and open the list."]],
    sizes: [["default", ""]],
    states: { default: "Static.", pressed: "Tappable callouts: `opacity.pressed` 0.82.", focus: "Web: accent ring.", disabled: "Not applicable.", loading: "Not applicable.", error: "Danger or negative tone.", selected: "Not applicable." },
    props: [["tone", "status tone", "'info'", ""], ["icon", "IconName", "—", ""], ["title", "string", "—", ""], ["text", "string", "—", ""], ["onPress", "() => void", "—", "Makes it tappable: chevron, button role, named \"title. text\""]],
    tokens: ["status colors", "tint", "surface", "text", "subtle", "radius.card"],
    a11y: ["Warnings use `role=\"status\"` or `alert` only when they appear after an action.", "A tappable callout is one button named with its title and text."],
    dos: ["Give the callout itself the tap (`onPress`), rather than wrapping it in another pressable.", "Lead with the fact, then what to do.", "Show that a callout is tappable: a chevron, or an action pill under the text.", "Pick the tone from the status roles (`warning` to check, `danger` broken, `positive` good news), not from the colors that mark a figure's direction."],
    donts: ["Use more than one callout in a row: merge them, or move the extra ones into the list as rows with a status pill."],
    html: `<div class="ds-stack">
  <div class="ds-callout ds-callout--warning ds-callout--action" role="button" tabindex="0"><span class="ds-callout__icon">${I("repeat")}</span><div class="ds-callout__body"><div class="ds-callout__title">2 requests to review</div><div class="ds-callout__text">Lan asked to join Book club. Let them in?</div></div>${I("chevron-right", 18, " ds-callout__chevron")}</div>
  <div class="ds-callout ds-callout--warning"><span class="ds-callout__icon">${I("warning")}</span><div class="ds-callout__body"><div class="ds-callout__title">Backup needs attention</div><div class="ds-callout__text">The last backup is 12 days old. Back up now to keep your lists safe.</div></div></div>
  <div class="ds-callout ds-callout--positive"><span class="ds-callout__icon">${I("trending-up")}</span><div class="ds-callout__body"><div class="ds-callout__title">Best week so far</div><div class="ds-callout__text">You finished 24 tasks, 6 more than your average.</div></div></div>
  <div class="ds-callout"><span class="ds-callout__icon">${I("info")}</span><div class="ds-callout__body"><div class="ds-callout__title">Shared lists</div><div class="ds-callout__text">People you invite can add and finish tasks.</div></div></div>
</div>`,
    rn: `<Callout tone="warning" icon="warning" title="Backup needs attention" text="The last backup is 12 days old." onPress={openBackup} />`,
    invented: []
  },
  {
    id: "hint-note",
    name: "Hint note",
    group: "Feedback",
    source: "src/shared/ui/layout.tsx (HintNote), src/shared/ui/common.ts (hint, HINT_LINE)",
    summary: "A hint with a small icon in front. The icon sits centred on the hint's first line and stays there when the text wraps.",
    use: ["A footnote under a list or a card that states a rule or a limit.", "A side note on a setting that needs a signal, such as a blocked permission (warning icon)."],
    avoid: ["A field's hint: plain hint, no icon.", "Something to act on now: use Callout."],
    anatomy: ["Row: icon box, then the text; gap `space.xs` 4, top-aligned", "Icon box: one hint line tall (17) with the hint's 4 top margin, so the icon (14; 16 for a warning) centres on line one; `muted`, or a status tone when it carries one", "Text: the hint style, 12/17 regular `muted`, wraps"],
    variants: [["info", "`info` icon, `muted`."], ["warning", "`warning` icon 16 in `warning`; the text stays `muted`. Often followed by a button that fixes it (\"Open settings\")."]],
    sizes: [["default", "icon 14 in a 17 box"]],
    states: { default: "Static.", pressed: "Not applicable.", focus: "Not applicable.", disabled: "Not applicable.", loading: "Not applicable.", error: "Warning variant.", selected: "Not applicable." },
    props: [["icon", "IconName", "—", ""], ["text", "string", "—", ""], ["color", "string", "muted", "The icon's color only"], ["iconSize", "number", "14", ""]],
    tokens: ["muted", "warning", "text.label", "space.xs"],
    a11y: ["The icon is decorative; when it carries a state (warning), the text says it too."],
    dos: ["Keep the tone on the icon and the text `muted`: small colored text reads poorly.", "Centre the icon on the first line by giving it a box one line tall."],
    donts: ["Centre the icon on the whole block: over two lines it floats between them.", "Top-align a bare icon beside text that has a top margin: it sits above the first line."],
    html: `<div class="ds-card ds-stack">
  <div class="ds-hint-note"><span class="ds-hint-note__icon">${I("info")}</span><p class="ds-hint-note__text">Only for sharing. These codes stay on this phone, except in a picture you send.</p></div>
  <div class="ds-hint-note" style="--ds-hint-note-color:var(--ds-warning)"><span class="ds-hint-note__icon">${I("warning", 16)}</span><p class="ds-hint-note__text">Reminders are not allowed to show. Allow notifications in the phone's settings, then turn this on again.</p></div>
  <button class="ds-btn ds-btn--secondary">${I("settings")}<span class="ds-btn__label">Open settings</span></button>
</div>`,
    rn: `<HintNote icon="info" text="Only for sharing. These codes stay on this phone." />
<HintNote icon="warning" iconSize={16} color={colors.warning} text="Reminders are not allowed to show…" />`,
    invented: []
  },
  {
    id: "spinner",
    name: "Spinner",
    group: "Feedback",
    source: "Platform activity indicator in `accent` (application root, sync screen)",
    summary: "An indeterminate circular indicator for short waits, in the accent color.",
    use: ["Loading a screen's data, a running action in a header or button."],
    avoid: ["Known progress: use Progress bar.", "Waits over a few seconds without explanation: add a line of text."],
    anatomy: ["Ring: 20 (16 small, 32 large), 2.5px stroke, current color with a 25% track, 0.8s rotation"],
    variants: [["accent", "Default."], ["on color", "Inherits `onAccent` / `onHero` inside buttons and the feature card."]],
    sizes: [["16", "inside buttons, fields"], ["20", "headers"], ["32", "page loading"]],
    states: { default: "Rotating.", pressed: "Not applicable.", focus: "Not applicable.", disabled: "Not applicable.", loading: "It is the loading state.", error: "Replace with an error message.", selected: "Not applicable." },
    props: [["size", "'sm' | 'md' | 'lg'", "'md'", ""], ["color", "string", "colors.accent", ""], ["label", "string", "'Loading'", "Accessible name"]],
    tokens: ["accent"],
    a11y: ["`role=\"status\"` with a label; slows down under reduced motion."],
    dos: ["Center page spinners in the content area."],
    donts: ["Show a spinner for under ~300ms; it flashes."],
    html: `<div style="display:flex;gap:24px;align-items:center;color:var(--ds-accent)">
  <span class="ds-spinner ds-spinner--sm" role="status" aria-label="Loading"></span>
  <span class="ds-spinner" role="status" aria-label="Loading"></span>
  <span class="ds-spinner ds-spinner--lg" role="status" aria-label="Loading"></span>
  <button class="ds-btn ds-btn--primary ds-btn--inline is-loading" aria-busy="true"><span class="ds-spinner ds-spinner--sm"></span><span class="ds-btn__label">Saving</span></button>
</div>`,
    rn: `<ActivityIndicator color={theme.colors.accent} />`,
    invented: ["The CSS spinner's look (the app uses the platform indicator)."]
  },

  // ============================ OVERLAYS ============================
  {
    id: "bottom-sheet",
    name: "Bottom sheet",
    group: "Overlays",
    source: "src/shared/ui/sheets.tsx (BottomSheetModal)",
    summary: "A panel that slides up from the bottom for short tasks: pick, filter, edit a few fields. Drag the handle down or tap outside to close.",
    use: ["1-3 fields, a list to pick from, filters, item actions."],
    avoid: ["Long forms: use Page modal.", "Yes/no decisions: use Dialog."],
    anatomy: ["Scrim: `overlay` (or the screen blurred and dimmed by `blurBackdrop`)", "Sheet: `surface`, top corners `sheet` 28, max 90% height, `shadow.floating`", "Handle: 44 x 5, `controlStrong`, 10 from the top", "Header: min 58, padding left 20 / right 12, title 20 extra-bold up to 2 lines then \"…\" (a help sheet's title is a whole question), actions gap 4 + close", "Body: padding 4 / 20 / 20, gap 16, scrolls", "Footer (optional): hairline top divider, padding 12 / 20 / 16 + safe area, buttons gap 12"],
    variants: [["default", ""], ["with footer", ""], ["ask", "Before something costly that is not destructive (a large download, one on mobile data): the title is the question (\"Download on mobile data?\"), one line on what and how big, an optional \"Don't ask again\" checkbox, footer Cancel + the action's verb. The remembered choice is also a switch in Settings, so it can be turned back."], ["help", "A Help button's answer: no footer, 1–2 short lines (see Help button)."], ["notice", "Something changed without the user doing it (an option they used has locked, a setting fell back to its default): shown once. Body centered, gap 12, 12 below: a 64 round mark (`accent` soft tint, glyph 30 in `accent`), the statement in row-title type (\"Sunrise locked again: no reading goal was completed in the last 30 days.\"), then one hint line saying how to get it back, ending with a period, without repeating the statement (\"Complete a reading goal to unlock it again.\"). Footer: Secondary \"Got it\" + Primary to the place that fixes it (\"See goals\")."], ["celebration", "Something was earned: title by what matters most (\"Reward unlocked\", else \"Unlocked again\", else \"Goal completed\"). Body centered, gap 12: a large Medal (88, zooms in over 420ms with a slight overshoot), a lead line 14 medium `subtle`, then one line per thing earned (stretch, gap 8; each padding 12, radius `lg`, `surfaceSoft`, a 32 round tinted icon with glyph 18, then the text in row-title type), fading in 260ms from below, 210ms + 90ms each after the medal. No confetti, no mascot; nothing moves with reduced motion. Footer: Secondary \"See medals\" (only when something new was earned) + Primary \"Nice\"."], ["manage list", "The user's saved things (groups, templates): rows padding 12 vertical, gap 8, 1px dividers; name 14 bold, a 12/16 `muted` line 2 below (up to 2 lines); trailing icon buttons edit (`accent`) and delete (`dangerText`). Rename happens in the row: a field, then compact Cancel + Save at the right (gap 8), Save disabled while empty. Delete asks first in a destructive Dialog. Empty: a hint \"No saved groups.\""]],
    sizes: [["content height", "up to 90%"]],
    states: { default: "Slides up (220ms).", pressed: "Not applicable.", focus: "Focus moves into the sheet and is trapped there.", disabled: "Not applicable.", loading: "Body shows a Spinner; footer buttons loading.", error: "Field errors inside; Callout for sheet-level errors.", selected: "Not applicable." },
    props: [["open", "boolean", "—", ""], ["title", "string", "—", ""], ["onClose", "() => void", "—", ""], ["headerAction", "ReactNode", "—", ""], ["footer", "ReactNode", "—", ""], ["children", "node", "—", ""]],
    tokens: ["surface", "overlay", "blurBackdrop", "controlStrong", "divider", "radius.sheet", "size.sheetHeader", "shadow.floating"],
    a11y: ["`role=\"dialog\"` + `aria-modal` + `aria-labelledby` the title; Escape and Back close it; focus returns to the opener.", "The phone's Back closes the open sheet first (asking about unsaved changes where there are any), and only then leaves the page."],
    dos: ["Keep the footer visible above the keyboard.", "Close a sheet (and a Dialog or Page modal) left open on a page that another tab now covers: coming back shows the page, not a stale sheet.", "Open a small helper on top of a sheet when it returns to it: a help sheet, the Keypad, or the sheet behind a picker's \"Add …\" (the new item is picked once saved). Back closes only the top one."],
    donts: ["Open a sheet from a sheet for anything else; replace its content instead.", "Offer \"Don't ask again\" for something large or destructive."],
    demoHeight: 420,
    statesDemo: [["Notice", `<div class="ds-sheet" style="width:100%;animation:none"><div class="ds-sheet__header"><h2 class="ds-sheet__title">Back to the default look</h2></div><div class="ds-sheet__body"><div class="ds-notice"><span class="ds-notice__mark">${I("lock")}</span><div class="ds-notice__statement">Sunrise locked again: no reading goal was completed in the last 30 days.</div><div class="ds-notice__how">Complete a reading goal to unlock it again.</div></div></div><div class="ds-sheet__footer"><button class="ds-btn ds-btn--secondary">${I("close")}<span class="ds-btn__label">Got it</span></button><button class="ds-btn ds-btn--primary">${I("trophy")}<span class="ds-btn__label">See goals</span></button></div></div>`], ["Celebration", `<div class="ds-sheet" style="width:100%;animation:none"><div class="ds-sheet__header"><h2 class="ds-sheet__title">Reward unlocked</h2></div><div class="ds-sheet__body"><div class="ds-notice"><span class="ds-medal ds-medal--large" style="--ds-metal:var(--ds-metal-bronze)">${I("award")}</span><div class="ds-notice__lead">You finished your first reading goal.</div><div class="ds-earned"><div class="ds-earned__line"><span class="ds-earned__icon" style="--ds-tile-color:var(--ds-positive)">${I("check-circle")}</span><span>Read every evening</span></div><div class="ds-earned__line"><span class="ds-earned__icon" style="--ds-tile-color:var(--ds-metal-bronze)">${I("award")}</span><span>New medal: Reading · Bronze</span></div><div class="ds-earned__line"><span class="ds-earned__icon" style="--ds-tile-color:var(--ds-accent)">${I("palette")}</span><span>New look: Sunrise</span></div></div></div></div><div class="ds-sheet__footer"><button class="ds-btn ds-btn--secondary">${I("award")}<span class="ds-btn__label">See medals</span></button><button class="ds-btn ds-btn--primary">${I("check")}<span class="ds-btn__label">Nice</span></button></div></div>`]],
    html: `<div class="ds-scrim">
  <div class="ds-sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-t">
    <div class="ds-sheet__handle"></div>
    <div class="ds-sheet__header"><h2 class="ds-sheet__title" id="sheet-t">Move to list</h2><div class="ds-sheet__actions"><button class="ds-icon-btn" aria-label="Close">${I("close")}</button></div></div>
    <div class="ds-sheet__body">
      <div class="ds-chip-group"><button class="ds-chip is-selected"><span class="ds-chip__label">Home</span></button><button class="ds-chip"><span class="ds-chip__label">Work</span></button><button class="ds-chip"><span class="ds-chip__label">Errands</span></button></div>
    </div>
    <div class="ds-sheet__footer"><button class="ds-btn ds-btn--secondary">Cancel</button><button class="ds-btn ds-btn--primary">${I("check")}<span class="ds-btn__label">Move</span></button></div>
  </div>
</div>`,
    rn: `<BottomSheet open={open} title="Move to list" onClose={close}
  footer={<><Button variant="secondary" label="Cancel" onPress={close} /><Button icon="check" label="Move" onPress={move} /></>}>
  <ChoiceChips options={lists} value={list} onChange={setList} />
</BottomSheet>`,
    invented: []
  },
  {
    id: "page-modal",
    name: "Page modal",
    group: "Overlays",
    source: "src/shared/ui/sheets.tsx (PageModal)",
    summary: "A full-screen modal for create/edit forms: big title, close button, scrolling cards, sticky Cancel + Save footer.",
    use: ["Creating or editing an item with several groups of fields."],
    avoid: ["One or two fields: use Bottom sheet."],
    anatomy: ["Page: `background`, slides up", "Header: 64, padding left 20 / right 12, title 24 extra-bold, bordered close Icon button, decoration behind", "Content: padding 8 / 16, gap 16 between cards, bottom padding 120 + safe area", "Footer: fixed, `surface`, hairline top divider, padding 12 / 16 / 16 + safe area, Secondary + Primary"],
    variants: [["create", "Title \"New …\"."], ["edit", "Title \"Edit …\"; may add a Danger action inside the content."]],
    sizes: [["full screen", ""]],
    states: { default: "Open.", pressed: "Not applicable.", focus: "Focus goes to the first field (or the title).", disabled: "Save disabled until valid.", loading: "Save shows loading.", error: "Field errors; scroll to the first one.", selected: "Not applicable." },
    props: [["open", "boolean", "—", ""], ["title", "string", "—", ""], ["closeLabel", "string", "'Close'", ""], ["onClose", "() => void", "—", ""], ["footer", "ReactNode", "—", ""], ["children", "node", "—", "Cards"]],
    tokens: ["background", "surface", "divider", "space.modalBottom", "text.display"],
    a11y: ["`role=\"dialog\"` + `aria-modal`; closing asks to discard unsaved changes."],
    dos: ["Follow the form rhythm (see Form)."],
    donts: ["Put Save in the header."],
    demoHeight: 520,
    html: `<div class="ds-page-modal" role="dialog" aria-modal="true" aria-labelledby="pm-t">
  <div class="ds-page-modal__header"><h2 class="ds-page-modal__title" id="pm-t">New task</h2><button class="ds-icon-btn ds-icon-btn--bordered" aria-label="Close editor">${I("close")}</button></div>
  <div class="ds-page-modal__content">
    <section class="ds-card">
      <div class="ds-field"><label class="ds-field__label" for="pm-1">Title</label><input class="ds-input" id="pm-1" placeholder="What needs doing?"></div>
      <div class="ds-field"><span class="ds-field__label">Due date</span><button class="ds-select"><span class="ds-select__value">Fri, 11 Dec 2026</span>${I("calendar")}</button></div>
    </section>
  </div>
  <div class="ds-page-modal__footer"><button class="ds-btn ds-btn--secondary">${I("close")}<span class="ds-btn__label">Cancel</span></button><button class="ds-btn ds-btn--primary">${I("save")}<span class="ds-btn__label">Save</span></button></div>
</div>`,
    rn: `<PageModal open={open} title="New task" closeLabel="Close editor" onClose={close}
  footer={<><Button variant="secondary" icon="close" label="Cancel" onPress={close} /><Button icon="save" label="Save" onPress={save} /></>}>
  <Card>…</Card>
</PageModal>`,
    invented: []
  },
  {
    id: "dialog",
    name: "Dialog",
    group: "Overlays",
    source: "src/shared/ui/sheets.tsx (ConfirmDialog)",
    summary: "A centered card asking for one decision, with an icon, a question, the consequence and two buttons.",
    use: ["Confirming destructive or irreversible actions.", "A decision that must be made before going on."],
    avoid: ["Information only: use Callout or Toast.", "A question that shows a size or remembers the answer (\"Don't ask again\"): use a Bottom sheet (ask)."],
    anatomy: ["Scrim: `confirmOverlay` (or blur + `blurBackdrop`), padding 20", "Card: radius `xl` 24, padding 20, gap 12, `shadow.floating`, max width 420", "Icon: 48 circle, tone mixed 14% over surface, icon 22 in the tone (warning for destructive, check otherwise)", "Title 20 extra-bold; message 14/20 `subtle`", "Actions: Secondary (Cancel) + Primary or Danger, gap 12, 8 above"],
    variants: [["confirm", "Accent tone, Primary button."], ["destructive", "Danger tone, Danger button."]],
    sizes: [["default", "max 420 wide"]],
    states: { default: "Open.", pressed: "Buttons as Button.", focus: "Focus on the safe button (Cancel) for destructive dialogs.", disabled: "Not applicable.", loading: "Confirm button loading.", error: "Not applicable.", selected: "Not applicable." },
    props: [["open", "boolean", "—", ""], ["title", "string", "—", "A question"], ["message", "string", "—", "The consequence"], ["confirmLabel", "string", "—", "Same verb as the title"], ["cancelLabel", "string", "'Cancel'", ""], ["destructive", "boolean", "false", ""], ["icon", "IconName", "—", ""], ["onConfirm / onCancel", "() => void", "—", ""]],
    tokens: ["confirmOverlay", "surface", "danger", "accent", "subtle", "radius.xl", "shadow.floating"],
    a11y: ["`role=\"alertdialog\"`, labelled by the title and described by the message."],
    dos: ["Say whether Undo can bring it back."],
    donts: ["Use \"OK\" / \"Yes\" as the confirm label."],
    demoHeight: 360,
    html: `<div class="ds-scrim ds-scrim--center">
  <div class="ds-dialog ds-dialog--danger" role="alertdialog" aria-modal="true" aria-labelledby="dl-t" aria-describedby="dl-m">
    <span class="ds-dialog__icon">${I("warning")}</span>
    <h2 class="ds-dialog__title" id="dl-t">Delete this list?</h2>
    <p class="ds-dialog__message" id="dl-m">Its 12 tasks are deleted too. You can undo this for a few seconds.</p>
    <div class="ds-dialog__actions"><button class="ds-btn ds-btn--secondary">${I("close")}<span class="ds-btn__label">Cancel</span></button><button class="ds-btn ds-btn--danger">${I("trash")}<span class="ds-btn__label">Delete</span></button></div>
  </div>
</div>`,
    rn: `<ConfirmDialog open={open} destructive title="Delete this list?" message="Its 12 tasks are deleted too."
  confirmLabel="Delete" onConfirm={remove} onCancel={close} />`,
    invented: []
  },
  {
    id: "frosted-surface",
    name: "Frosted surface and scrim",
    group: "Overlays",
    source: "src/shared/ui/frosted.tsx (FrostedView, FrostedFill, useModalBackdrop)",
    summary: "Glass for floating chrome (tab bar, header buttons, feature-card chips) and the scrims behind overlays.",
    use: ["Floating elements over scrolling content or decoration."],
    avoid: ["Cards, rows and sheets: they stay solid.", "More than one or two live blurs on a screen."],
    anatomy: ["Frosted: blur behind + `frosted` tint (`heroFrosted` on the feature card)", "Fallback (blur off or unsupported): the solid color the tint shows over `surface`", "Scrim: `overlay` behind sheets, `confirmOverlay` behind dialogs; with blur: the app blurred and dimmed by `blurBackdrop`"],
    variants: [["frosted", ""], ["scrim", ""], ["scrim blurred", ""]],
    sizes: [["—", ""]],
    states: { default: "Blurred.", pressed: "Not applicable.", focus: "Not applicable.", disabled: "Blur off: solid fallback.", loading: "Not applicable.", error: "Not applicable.", selected: "Not applicable." },
    props: [["tint", "string", "colors.frosted", ""], ["intensity", "number", "40", "Blur strength"], ["live", "boolean", "false", "Real-time blur (keep to 1-2)"]],
    tokens: ["frosted", "heroFrosted", "floatingBorder", "overlay", "confirmOverlay", "blurBackdrop"],
    a11y: ["Text on glass must meet contrast against the solid fallback too."],
    dos: ["Offer a setting to turn blur off on slow devices."],
    donts: ["Put body text on glass."],
    html: `<div style="position:relative;height:150px;border-radius:20px;overflow:hidden;background:var(--ds-hero-gradient)">
  <div style="position:absolute;inset:0;display:grid;place-items:center;gap:8px">
    <div class="ds-frosted" style="padding:14px 18px;border-radius:999px;border:1px solid var(--ds-floating-border);font-weight:700">Frosted pill</div>
  </div>
</div>`,
    rn: `<FrostedView live tint={theme.colors.frosted} style={styles.tabPill}>…</FrostedView>`,
    invented: []
  },

  // ============================ LAYOUT ============================
  {
    id: "screen",
    name: "Screen",
    group: "Layout",
    source: "src/shared/ui/layout.tsx (ScrollScreen pullToRefresh), src/shared/ui/common.ts (contentPad), src/shared/ui/collapsingHeader.tsx + src/shared/scrollReveal.ts (header block that hides, back to top), src/shared/ui/pullRefresh.tsx + src/shared/pullRefreshState.ts",
    summary: "A scrolling page body: 16 side padding, 12 on top, 112 at the bottom for the floating tab bar, sections with headers.",
    use: ["Every main and sub-page."],
    avoid: ["Modals (they have their own padding)."],
    anatomy: ["Background `background`", "Header (App or Screen header)", "Content: padding 12 / 16 / 112 + safe area", "Blocks 12 apart; sections start with a Section header (24 above, 12 below)", "Optional faint backdrop decoration behind everything", "List screen header block (optional): search, view tabs and filters over the list, 12 below; the list starts under it (its top padding is the block's height), so nothing moves when the block hides", "Back to top (long lists): a round frosted pill centered 8 above the tab bar line: min 40, 1px `floatingBorder`, `shadow.raised`, padding 0 12, gap 4, `arrow-up` 16 + \"Top\" 13 bold, both `accent`"],
    variants: [["with tab bar", "112 bottom padding."], ["without tab bar", "24 + safe area."], ["hiding header block", "Scrolling down 56 from where the scroll last turned hides the block (it slides up by its height and fades, 200ms ease-out cubic, and stops taking taps); scrolling up 56 shows it again. Within the block's own height from the top it always shows. Once the list has moved, a `background` fill fades in behind the block (120ms) so rows never show through. It stays shown while its search is focused, its filters are open, selection mode is on, or any sheet, dialog or page modal is open. With reduced motion it jumps."], ["with back to top", "The pill shows past 520 of scroll and hides at the end of the list; it rises 10 and grows from 0.92 over 220ms."], ["pull to refresh", "Main tabs: the system refresh control in `accent` on `surfaceRaised`, placed under the header block. One refresh at a time (a pull during one starts nothing); the spinner stays until it settles, with no minimum time and no text. A failure says so in a toast."]],
    sizes: [["phone", "Design at 360 wide"], ["web / tablet", "One centered column, max ~560 (`.ds-column`)"]],
    states: { default: "", pressed: "Not applicable.", focus: "Not applicable.", disabled: "Not applicable.", loading: "Page spinner centered, or skeleton cards.", error: "Callout at the top with a retry action.", selected: "Not applicable." },
    props: [["header", "ReactNode", "—", ""], ["tabBar", "boolean", "true", "Bottom padding"], ["children", "node", "—", ""], ["onScroll / scrollOffset", "", "—", "Restore position per tab"], ["pullToRefresh", "boolean", "false", "Main tabs"]],
    tokens: ["background", "space.lg", "space.md", "space.pageBottom", "space.xxl"],
    a11y: ["One `main` landmark; headers in order (h1 page, h2 sections)."],
    dos: ["Keep the scroll position when switching tabs.", "Hide only the header block on scroll; the tab bar and the page header stay."],
    donts: ["Let content run under the tab bar without bottom padding."],
    html: `<div class="ds-screen" style="max-width:360px">
  <header class="ds-screen-header"><button class="ds-icon-btn ds-icon-btn--bordered" aria-label="Back">${I("chevron-left")}</button><div class="ds-screen-header__titles"><h1 class="ds-screen-header__title">Insights</h1></div></header>
  <main class="ds-screen__content ds-screen__content--no-tabs">
    <div class="ds-callout ds-callout--accent"><span class="ds-callout__icon">${I("sparkles")}</span><div class="ds-callout__body"><div class="ds-callout__title">Steady week</div><div class="ds-callout__text">You finished something every day.</div></div></div>
    <div class="ds-section-header"><h2 class="ds-section-header__title" style="flex:1">This week</h2></div>
    <div class="ds-stat-row"><div class="ds-stat"><span class="ds-figure ds-stat__value">24</span><span class="ds-stat__label">Done</span></div><div class="ds-stat"><span class="ds-figure ds-stat__value">3</span><span class="ds-stat__label">Late</span></div><div class="ds-stat"><span class="ds-figure ds-stat__value">6h</span><span class="ds-stat__label">Focus</span></div></div>
    <div style="display:flex;justify-content:center;margin-top:8px"><button class="ds-back-to-top">${I("arrow-up")}Top</button></div>
  </main>
</div>`,
    rn: `<ScrollScreen scrollOffset={offset} onScrollOffsetChange={setOffset}>…</ScrollScreen>`,
    invented: ["Web max column width (~560)."]
  },
  {
    id: "form",
    name: "Form",
    group: "Layout",
    source: "src/features/**/EditorModal.tsx (add-entry form), src/features/**/AccountsScreen.tsx (an editor sheet: scan row, fold row), src/features/**/SubscriptionSheets.tsx (FormProblem, first blocking field), src/features/**/DebtEditorModal.tsx (essentials first, options summary line, people tokens), src/features/**/DebtSplitSection.tsx (live summary, save as a group), src/shared/ui/common.ts (field)",
    summary: "The fixed rhythm for every form: fields grouped in cards, label `space.label` (6) above control, `space.md` (12) between fields, 16 between cards, sticky Cancel + action.",
    use: ["Any create, edit or settings form."],
    avoid: ["Free layouts with ad-hoc spacing."],
    anatomy: ["Cards by topic, 16 apart; each: padding 16, gap 12", "Field: label → `space.label` 6 → control → (`space.xs` 4 → hint)", "Group heading: field label 8 above its first field; fields under it 12 apart", "Two short fields may share a row (equal width, gap 12)", "Checkbox rows and suggestion chips count as fields in the 12 rhythm", "Footer: Cancel (secondary) + action (primary), equal width, gap 12", "Form error (when saving fails for the whole form): first in the body, an `alert` icon 16 `danger` + 13 semibold text in `dangerText`, gap 8, centered on the text, role alert; an error about one field goes under that field", "Fill from a scan (optional): first in the form, two Secondary buttons in a wrapping row (gap 8, each at least 40% wide): scan with the camera, pick a photo. What is read fills the fields and stays editable; a code that cannot be used leaves the form as it was, with a short message", "Optional part, folded: a fold row (14/20 bold `text`, chevron 18 `muted` down / up, 4 above and below, gap 8; `aria-expanded`) shows the fields under it. Nothing in it is asked for, and a saved value stays unless it is changed there", "Fields that apply only to some choices (a number only for some kinds) show and hide with that choice. A field that cannot apply right now gives its place to one line saying why (`info` 14 `muted` + 12/17 `muted` hint, gap 4, min 24), never a disabled field",
      "Essentials first: the first card holds only what must be filled in; a two-way choice that changes the meaning of everything below (which direction, which kind) sits on top as an untitled Segmented control",
      "Options line (the usual choices folded into one line): min 48, radius `lg`, gap 8: icon 18 `subtle` (`settings`; `lock` when they can no longer change), the current choices as short phrases joined by \" · \" (14/20 medium `text`, wraps; empty ones left out: \"Paper copy · Today · Due 30/11\"), chevron 16 `accent`. Tapping opens the choices in place; `aria-expanded`, named with the summary plus \"Show more options\"",
      "Second fold style, for a short tail of a form: \"More\" 14 bold `accent` + chevron 16 `accent`, gap 4, 8 above and below, at the start",
      "Live summary (optional): the one check of a calculated part, updated while typing: padding 12, radius `lg`, gap 8, icon 16; `surfaceSoft` with an `accent` icon and 14/20 medium `text` (\"Split evenly: 3 people, 4 pages each\"); when it blocks the save, `dangerSoft` with an `alert` icon and the text in `dangerText`",
      "Reveal on demand: a Pill button (\"Save as a group\", `add`) that turns into its field when tapped"],
    variants: [["page modal form", ""], ["sheet form", "1-3 fields, body gap 16."], ["with scan", "A scan row first, for forms a printed code can fill (a contact or a ticket from its code)."]],
    sizes: [["—", ""]],
    states: { default: "", pressed: "Not applicable.", focus: "One field focused at a time; the page scrolls it above the keyboard.", disabled: "Either Save stays disabled until the form is valid (short forms whose one check is in view), or Save stays enabled and checks on press (long forms).", loading: "Save loading; fields read-only.", error: "Checked on Save: only the first field that blocks it gets one sentence in its error slot and the focus, which scrolls it into view; the message goes as soon as that field changes. A field without an error slot (a date button) gets the same red line under it. A form error at the top is cleared while a field error shows.", selected: "Not applicable." },
    props: [["—", "", "", "A layout recipe; compose Card, Field, Select, Checkbox, Button"]],
    tokens: ["space.lg", "space.md", "space.sm", "space.xs"],
    a11y: ["Every control has a visible label; errors are linked with `aria-describedby`; required fields say so in text."],
    dos: ["Put the most important field first (title, quantity, name).", "Fold optional fields that most people skip, and say \"(optional)\" in the fold row.", "Start a fold or options line open when it holds a saved value the user set (a due date).", "Tell the user why Save did nothing, at the field, in one sentence."],
    donts: ["Place a label directly under the control above it.", "Ask for a value the app does not need; fold it instead."],
    html: `<div class="ds-form" style="max-width:360px">
  <section class="ds-card">
    <div class="ds-field"><label class="ds-field__label" for="fm-1">Title</label><input class="ds-input" id="fm-1" value="Book the dentist"><div class="ds-field__hint">Keep it short; add details below.</div></div>
    <div class="ds-chip-group"><button class="ds-chip ds-chip--suggestion">${I("sparkles")}<span class="ds-chip__label">Call the clinic</span></button></div>
    <div class="ds-field-row">
      <div class="ds-field"><span class="ds-field__label">Due date</span><button class="ds-select"><span class="ds-select__value">11 Dec</span>${I("calendar")}</button></div>
      <div class="ds-field"><span class="ds-field__label">Time</span><button class="ds-select"><span class="ds-select__value">09:30</span>${I("chevron-down")}</button></div>
    </div>
  </section>
  <section class="ds-card">
    <div class="ds-form__group"><span class="ds-field__label">Reminders</span>
      <div class="ds-form__group-fields">
        <label class="ds-check" style="min-height:0"><input class="ds-check__input" type="checkbox" checked><span class="ds-check__box"></span><span class="ds-check__label">The day before</span></label>
        <label class="ds-check" style="min-height:0"><input class="ds-check__input" type="checkbox"><span class="ds-check__box"></span><span class="ds-check__label">One hour before</span></label>
      </div>
    </div>
  </section>
  <section class="ds-card">
    <button class="ds-fold" aria-expanded="false"><span>Starting count (optional)</span>${I("chevron-down")}</button>
  </section>
  <div class="ds-btn-row"><button class="ds-btn ds-btn--secondary">Cancel</button><button class="ds-btn ds-btn--primary">Save</button></div>
</div>
<div class="ds-form" style="max-width:360px;margin-top:24px">
  <section class="ds-card">
    <div class="ds-segmented__track" role="radiogroup" aria-label="Direction"><button class="ds-segmented__item" role="radio" aria-checked="true">I host</button><button class="ds-segmented__item" role="radio" aria-checked="false">I join</button></div>
    <div class="ds-field"><label class="ds-field__label" for="fm-b">Book</label><input class="ds-input" id="fm-b" value="The Long Walk"></div>
    <div class="ds-field"><span class="ds-field__label">Shelf</span><div class="ds-field-reason">${I("info")}<span>Shared books keep the owner's shelf.</span></div></div>
    <div class="ds-field"><span class="ds-field__label">People</span><div class="ds-chip-group"><button class="ds-chip ds-chip--token" aria-label="Remove Mai Khanh"><span class="ds-chip__label">Mai Khanh</span>${I("close")}</button><button class="ds-chip ds-chip--token" aria-label="Remove Duc Anh"><span class="ds-chip__label">Duc Anh</span>${I("close")}</button></div></div>
    <div class="ds-live-summary">${I("people")}<span>Shared by 3 people: one week each.</span></div>
    <div><button class="ds-pill-btn">${I("add")}Save as a group</button></div>
  </section>
  <section class="ds-card">
    <button class="ds-options-line" aria-expanded="false" aria-label="Paper copy · Today · Due 30/11. Show more options">${I("settings")}<span>Paper copy · Today · Due 30/11</span>${I("chevron-down")}</button>
  </section>
  <div class="ds-btn-row"><button class="ds-btn ds-btn--secondary">Cancel</button><button class="ds-btn ds-btn--primary">Save</button></div>
</div>`,
    rn: `<PageModal title="New task" footer={…}>
  <Card><TextField label="Title" … /><SuggestionChips … /><DateField label="Due date" … /></Card>
  <Card><CheckboxRow label="The day before" … /></Card>
</PageModal>`,
    invented: []
  }
];
