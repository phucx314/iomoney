const fs = require("fs");
const path = require("path");
const { AndroidConfig, XML, withAndroidColors, withAndroidColorsNight, withAndroidStyles, withDangerousMod } = require("expo/config-plugins");

/**
 * IOMoney's Android splash, in place of the Expo template's (a white screen with a grey grid and
 * circle). The splash shows before any JS runs, so it follows the phone's light or dark mode,
 * never the theme picked in the app: the background of Jungle, which the loading page starts in (#F2F5EC light, #0B1611
 * dark) with Coine in the middle.
 *
 * - Android 12 and later (values-v31): the system splash, with Coine as its icon. The system
 *   masks that icon to a circle: res/drawable-<density>/iomoney_splash_logo.png is a 288dp
 *   square with all of Coine inside the middle 192dp circle (tests/splash-plugin.test.js).
 * - Earlier versions: the window background is res/drawable/iomoney_splash.xml, the same color
 *   with the same picture centred, so Coine shows the same size there.
 * - AppTheme (the theme MainActivity switches to) gets the plain color as its window background,
 *   so the moment between the splash and the first frame drawn by React is that color too, and
 *   no logo shows behind the keyboard as it opens or closes.
 *
 * Every step sets a value or copies a file, so running prebuild again gives the same result.
 */

const COLOR = "iomoney_splash_background";
const LIGHT = "#F2F5EC";
const DARK = "#0B1611";
const LOGO = "iomoney_splash_logo";
const BACKGROUND = "iomoney_splash";
const SPLASH_THEME = { name: "Theme.App.SplashScreen", parent: "AppTheme" };
const RES = path.join(__dirname, "res");

function setColor(xml, value) {
  return AndroidConfig.Colors.assignColorValue(xml, { name: COLOR, value });
}

/** values/styles.xml: AppTheme's window is the plain color; the splash window has Coine on it. */
function setStyles(xml) {
  xml = AndroidConfig.Styles.assignStylesValue(xml, { add: true, parent: AndroidConfig.Styles.getAppThemeGroup(), name: "android:windowBackground", value: `@color/${COLOR}` });
  return AndroidConfig.Styles.assignStylesValue(xml, { add: true, parent: SPLASH_THEME, name: "android:windowBackground", value: `@drawable/${BACKGROUND}` });
}

/**
 * values-v31/styles.xml: on Android 12+ a style here replaces the whole values/ one, so it sets the
 * window background again (the color only: the system splash draws Coine) and the splash's own two.
 */
function setStylesV31(xml) {
  const items = [
    ["android:windowBackground", `@color/${COLOR}`],
    ["android:windowSplashScreenBackground", `@color/${COLOR}`],
    ["android:windowSplashScreenAnimatedIcon", `@drawable/${LOGO}`]
  ];
  for (const [name, value] of items) xml = AndroidConfig.Styles.assignStylesValue(xml, { add: true, parent: SPLASH_THEME, name, value });
  return xml;
}

/** Every file under res/, as paths relative to it (drawable/iomoney_splash.xml, drawable-mdpi/…png). */
function resourceFiles(dir = RES, base = "") {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const relative = path.join(base, entry.name);
    return entry.isDirectory() ? resourceFiles(path.join(dir, entry.name), relative) : [relative];
  });
}

async function writeResources(resDir) {
  for (const file of resourceFiles()) {
    fs.mkdirSync(path.join(resDir, path.dirname(file)), { recursive: true });
    fs.copyFileSync(path.join(RES, file), path.join(resDir, file));
  }
  const v31 = path.join(resDir, "values-v31", "styles.xml");
  fs.mkdirSync(path.dirname(v31), { recursive: true });
  const xml = await XML.readXMLAsync({ path: v31, fallback: '<?xml version="1.0" encoding="utf-8"?><resources></resources>' });
  await XML.writeXMLAsync({ path: v31, xml: setStylesV31(xml) });
}

function withSplash(config) {
  config = withAndroidColors(config, (mod) => {
    mod.modResults = setColor(mod.modResults, LIGHT);
    return mod;
  });
  config = withAndroidColorsNight(config, (mod) => {
    mod.modResults = setColor(mod.modResults, DARK);
    return mod;
  });
  config = withAndroidStyles(config, (mod) => {
    mod.modResults = setStyles(mod.modResults);
    return mod;
  });
  return withDangerousMod(config, [
    "android",
    async (mod) => {
      await writeResources(path.join(mod.modRequest.platformProjectRoot, "app", "src", "main", "res"));
      return mod;
    }
  ]);
}

module.exports = withSplash;
module.exports.setColor = setColor;
module.exports.setStyles = setStyles;
module.exports.setStylesV31 = setStylesV31;
module.exports.writeResources = writeResources;
module.exports.resourceFiles = resourceFiles;
module.exports.SPLASH = { COLOR, LIGHT, DARK, LOGO, BACKGROUND };
