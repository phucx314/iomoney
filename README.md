# IOMoney

Offline expense manager built with Expo React Native.

## Features

- Local SQLite database, no backend required.
- Money Lover CSV import/export with the same columns:
  `ID, Note, Amount, Category, Account, Currency, Date, Event, Exclude Report`
- IOMoney native CSV import/export for full-fidelity offline sync, including
  stable `uid`, `report_group`, `important`, timestamps, and `deleted_at`.
- Strict `dd/MM/yyyy` date validation to avoid Excel locale swaps.
- Dashboard by month with income, expense, net, and category breakdown.
- Search/filter transactions by month, category, and flow.
- Add, edit, delete, and long-press delete transactions.

## Run

Built on Expo SDK 54 for current Expo Go installs. Requires Node.js `>=20.19.4`.

```powershell
cd "C:\Users\acer\Documents\Code Base\iomoney"
npm install
npm run start
```

Then scan the Expo QR code with Expo Go, or press `a` for Android emulator.

## CSV Workflow

Use `IOMoney native CSV` for backup and app-to-app sync. It preserves every
field the app owns:

```text
schema_version, uid, external_id, note, amount, category, report_group, account, currency, date, event, exclude_report, important, created_at, updated_at, deleted_at
```

Use `Money Lover CSV` only for compatibility with Money Lover:

```text
ID, Note, Amount, Category, Account, Currency, Date, Event, Exclude Report
```

Keep CSV dates as text in `dd/MM/yyyy` for both formats.

The Money Lover importer detects duplicate rows using:

```text
date + amount + note + category + account
```

The IOMoney native importer syncs rows by stable `uid` and keeps deleted rows
as `deleted_at` tombstones so deletions can be carried across CSV sync.

## Themes

All colors, typography, spacing, radius, shadows, and decorative art come from
theme tokens in `src/theme`. Screens never hard-code colors; they read tokens
through `useTheme()` or `makeStyles()`.

- Bundled themes: Tropical Jungle (default), Classic Slate, Desert Dunes,
  Christmas Eve, Tet 2027 (Year of the Goat), Summer Beach, Noir & Gold
  (luxury, Playfair Display titles) and Cosmic Voyage (space).
- Settings > Appearance picks the theme and the mode (System / Light / Dark).
  Both choices are saved in the local `settings` table.
- Themes ship with SVG art (`react-native-svg`) for the header, page headers,
  backdrop, dashboard card, empty states, avatar, and section titles.
- Icons are an in-house SVG set in `src/shared/icons`; no emoji are used in the UI.
  Each theme sets the icon stroke width and the small accent drawn on category
  icons (`icon.flourish`: leaf, shell, diamond or sparkle).
- Money amounts use the `numeric` font token (the same as `extraBold` in most
  themes) and ask for lining figures, so a serif with old-style figures, like
  Noir & Gold's Playfair Display, still lines amounts up.

To add a theme, create one file `src/theme/themes/<id>.theme.tsx` that
default-exports a `ThemeDefinition` (see `jungle.theme.tsx`). It is discovered
automatically and appears in Settings. Fill `palettes.light` and
`palettes.dark`, and point `artwork` at your own art components or reuse
`jungleArtwork` / `classicArtwork`.

Optionally set `mascotOutfit` ("classic", "jungle", "desert", "christmas",
"tet", "beach", "luxury" or "cosmos") to dress the mascot for your theme. A new
outfit also needs its headwear in `src/widgets/svg.ts` for the home-screen widgets.

Settings > Appearance also has a Frosted blur switch; with it off, frosted
surfaces are painted solid, which is lighter on slow phones.

On Android each live blur re-draws the whole screen on every scrolled frame, so
only the floating tab bar and the modal backdrop blur for real
(`<FrostedFill live />`); other frosted chips and buttons are painted solid.

### Mascot

Coine, the app mascot, is drawn in SVG in `src/theme/mascot.tsx`:
`<Mascot pose="wave" size={160} />`. Poses: idle, wave, cheer, point, think,
sleep, love, surprised, oops, celebrate, coin and peek (`MASCOT_POSES` lists
them with suggested uses, e.g. onboarding tips). It wears the active theme's
outfit unless `outfit` is passed. Every pose is also a profile avatar, next to
20 built-in drawings and the option to pick a photo from the phone.

## Home-screen widgets

Widgets show this month's net cashflow, income and expense in the active
theme's colors, with a + button that opens a new transaction
(`iomoney://add`). The app redraws them after every data or theme change
(`refreshWidgets()` in `src/widgets`).

- Android (`react-native-android-widget`): 2x1, 2x2, 4x1 and 4x2, declared in
  the plugin block of `app.json` and drawn by `src/widgets/IOMoneyWidget.tsx`.
  A background task registered in `index.ts` renders them from the local
  database, even when the app is closed. Run `npx expo prebuild -p android`
  after changing the widget list.
- iOS (`@bacons/apple-targets`, SwiftUI in `targets/widget`): Small (2x2),
  Medium (4x2), and Lock Screen rectangular / inline. iOS has no 2x1 or 4x1
  home-screen size. The app shares data through the App Group
  `group.com.local.iomoney`. Set `ios.appleTeamId` in `app.json`, then build
  on macOS or with EAS.

Because `react-native-svg` is a native module, rebuild the Android app once
(`gradlew assembleRelease` or EAS) after pulling this change.

## Build

Use EAS when ready. `preview` creates an APK you can install directly on Android. `production` creates an AAB for Google Play.

```powershell
npm install -g eas-cli
eas login
eas build --platform android --profile preview
eas build --platform android --profile production
```

## Local Android Release Notes

Local release builds can be much slower than EAS, especially on the first run.
EAS has a warmed Android environment and better cache; local Gradle has to
configure and compile native Android, Kotlin, CMake/NDK, and Expo modules on
this machine.

If local builds are unstable or hit OOM, keep the conservative Gradle settings:

```properties
org.gradle.jvmargs=-Xmx1024m -XX:MaxMetaspaceSize=384m -Dfile.encoding=UTF-8
org.gradle.parallel=false
org.gradle.workers.max=2
```

If Windows pagefile is enabled again and the machine is stable, these can be
raised later for faster local builds. Build with:

```powershell
cd "C:\Users\acer\Documents\Code Base\iomoney\android"
.\gradlew assembleRelease --build-cache
```
