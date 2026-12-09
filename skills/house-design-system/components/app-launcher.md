# App launcher row

**Group:** Actions · [All components](README.md)

Buttons that hand the user over to another app on the device: the two opened last, by short name, then a compact "Other…" that opens a pick sheet.

## When to use

- Finishing a task in another installed app (pay, navigate, message), where the user has a favourite among several.

## When not to use

- Actions inside your own app: use Button.
- A fixed list of apps that does not depend on what is installed.

## Anatomy

- Row: one line, gap 8; at most two app buttons, then "Other…"
- App button: min height `size.control` 48, radius `round`, 1px `border`, `surfaceRaised`, padding 0 × `space.sm` 8; logo 18 high + 14 bold `text`, gap 8 (4 when two apps share the row); app buttons share the free width
- One app: "Open <short name>" with its logo. Two apps: short names only
- "Other…": text only, padding 0 × `space.md` 12, as wide as its text
- Nothing remembered: one "Open app" button with the `open` icon 17 in `accent`, which opens the pick sheet
- Pick sheet: Bottom sheet "Open with": rows with 16 above and below, logo 24, title 14 bold, chevron 18 `muted`, 1px `divider`; a hint 12 `muted` under the list
- Check sheet (long press on "Other…", for testing): a hint, then one block per app with 16 above and below and gap 8: head (logo 20, title 14 bold, id 12 `muted`), `label: value` lines 12/16 `muted`, and an optional switch line (12 `muted` text + Switch); dividers between blocks; a closing hint. All text selectable

## Variants

| Variant | Description |
|---|---|
| one app | "Open <name>" with its logo. |
| two apps | Short names, each as wide as its content. |
| none remembered | "Open app" that opens the pick sheet. |
| check sheet | Diagnostic list behind a long press, for testing on a device. |

## Sizes

| Size | Spec |
|---|---|
| button | 48 high |
| logo | 18 on the row, 24 in the pick sheet, 20 in the check sheet |

## States

| State | Look and behaviour |
|---|---|
| default | Bordered round buttons on `surfaceRaised`. |
| pressed | Opacity 0.82. |
| focus | Web: accent ring. |
| disabled | Not applicable: the row is not shown when no known app is installed. |
| loading | Not applicable. |
| error | If the app cannot be opened, a Toast says so (house default). |
| selected | No selected look: the app opened last moves to the front, from the row or from the sheet. |

## API

Neutral props for any implementation (React Native names shown; map them to your stack).

| Prop | Type | Default | Notes |
|---|---|---|---|
| `apps` | `App[]` | — | Known apps installed on the device |
| `recent` | `string[]` | [] | App ids opened last, latest first |
| `limit` | `number` | 2 | Apps on the row |
| `onOpen` | `(app) => void` | — |  |
| `onRecentChange` | `(ids) => void` | — | Called with the new order after an open |

## Tokens

`surfaceRaised`, `border`, `text`, `accent`, `muted`, `divider`, `radius.round`, `size.control`, `space.sm`, `space.xs`, `space.md`

## Accessibility

- Each button is named with the full app name ("Open Trailmap"), even when it shows a short one.
- "Other…" is named "Open another app".
- The check sheet is a test tool: never hide a user feature behind a long press.

## Do and don't

- **Do:** Put the app opened last first.
- **Do:** Let a long name shrink a little (to 80%) before it is cut.
- **Do:** Say in the pick sheet's hint where the choice can be changed.
- **Don't:** Show more than two apps on the row: the rest go behind "Other…".
- **Don't:** Give "Other…" an icon: its text needs the room less than the app names do.

## Web

Include `tokens.css`, `components.css` and the icon sprite (`icons/sprite.svg`, inlined or same-origin).

```html
<div class="ds-stack">
  <div class="ds-launch-row"><button class="ds-launch" aria-label="Open Trailmap"><svg class="ds-launch__logo" viewBox="0 0 18 18" aria-hidden="true"><rect width="18" height="18" rx="4" fill="#0F766E"/><path d="M4 13l4-8 3 5 2-3 1 6z" fill="#fff"/></svg><span class="ds-launch__text">Open Trailmap</span></button></div>
  <div class="ds-launch-row">
    <button class="ds-launch ds-launch--named" aria-label="Open Trailmap"><svg class="ds-launch__logo" viewBox="0 0 18 18" aria-hidden="true"><rect width="18" height="18" rx="4" fill="#0F766E"/><path d="M4 13l4-8 3 5 2-3 1 6z" fill="#fff"/></svg><span class="ds-launch__text">Trailmap</span></button>
    <button class="ds-launch ds-launch--named" aria-label="Open Notebird"><svg class="ds-launch__logo" viewBox="0 0 18 18" aria-hidden="true"><rect width="18" height="18" rx="4" fill="#7C3AED"/><circle cx="9" cy="9" r="4" fill="#fff"/></svg><span class="ds-launch__text">Notebird</span></button>
    <button class="ds-launch ds-launch--more" aria-label="Open another app"><span class="ds-launch__text">Other…</span></button>
  </div>
  <div class="ds-launch-row"><button class="ds-launch"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-open"/></svg><span class="ds-launch__text">Open app</span></button></div>
  <div class="ds-sheet" style="animation:none">
    <div class="ds-sheet__handle"></div>
    <div class="ds-sheet__header"><h3 class="ds-sheet__title">App check</h3><button class="ds-icon-btn ds-icon-btn--plain" aria-label="Close"><svg class="ds-icon" aria-hidden="true"><use href="#ds-icon-close"/></svg></button></div>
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
</div>
```

## React Native

```tsx
<AppLauncherRow apps={installedApps} recent={recentIds} onRecentChange={saveRecent} onOpen={(app) => openApp(app)} />
```

## Not from the reference app

House defaults added here; the reference implementation has no such value:

- Pressed opacity 0.82 (the app uses 0.6).
- Focus ring and the error toast.

Reference: IOMoney src/features/**/BankAppButtons.tsx (BankAppButton, BankAppRow, BankAppPickSheet, BankAppCheckSheet), src/domain/bankApps.ts (BANK_APP_ROW_LIMIT, rememberBankApp).
