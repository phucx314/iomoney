const fs = require("fs");
const path = require("path");
const { withAndroidManifest, withAppBuildGradle } = require("expo/config-plugins");

const DEPENDENCIES = "com.google.mlkit.vision.DEPENDENCIES";
const PLACEHOLDER = "iomoneyMlkitDependencies";
const MARK = "// text-reader: ML Kit models Google Play fetches at install";

/** What expo-camera asks Google Play for ("barcode_ui" in expo-camera 17), read from its own manifest. */
function cameraDependencies(projectRoot) {
  const manifest = path.join(path.dirname(require.resolve("expo-camera/package.json", { paths: [projectRoot] })), "android/src/main/AndroidManifest.xml");
  const text = fs.readFileSync(manifest, "utf8");
  const tag = text.match(new RegExp(`<meta-data[^>]*${DEPENDENCIES.replace(/\./g, "\\.")}[^>]*>`));
  const value = tag && tag[0].match(/android:value="([^"]*)"/);
  if (!value) throw new Error(`text-reader: no ${DEPENDENCIES} in ${manifest}; check how its value must combine with "ocr".`);
  return value[1];
}

/**
 * The play build (iomoneyOcrModel=play, see android/build.gradle) asks Google Play to download the
 * text model when the app is installed. An app has one list of such models (comma-separated), and
 * expo-camera already sets it for its barcode scanner. A library's manifest cannot change that
 * value (expo-camera's wins the merge), so the app's own manifest sets it, from a placeholder:
 * expo-camera's value in the bundled build (the same manifest as before), plus ",ocr" in the play build.
 */
module.exports = function withTextReader(config) {
  config = withAndroidManifest(config, (mod) => {
    const { manifest } = mod.modResults;
    manifest.$["xmlns:tools"] = "http://schemas.android.com/tools";
    const app = manifest.application[0];
    const others = (app["meta-data"] ?? []).filter((item) => item.$["android:name"] !== DEPENDENCIES);
    const entry = { $: { "android:name": DEPENDENCIES, "android:value": `\${${PLACEHOLDER}}`, "tools:replace": "android:value" } };
    app["meta-data"] = [...others, entry];
    return mod;
  });
  return withAppBuildGradle(config, (mod) => {
    if (mod.modResults.contents.includes(MARK)) return mod;
    const camera = cameraDependencies(mod.modRequest.projectRoot);
    const line = [
      `        ${MARK} (modules/text-reader/app.plugin.js).`,
      `        manifestPlaceholders["${PLACEHOLDER}"] = (findProperty('iomoneyOcrModel') ?: 'bundled').toString().trim() == 'play' ? '${camera},ocr' : '${camera}'`
    ].join("\n");
    const contents = mod.modResults.contents.replace(/(\n\s*defaultConfig \{\n)/, `$1${line}\n`);
    if (contents === mod.modResults.contents) throw new Error("text-reader: defaultConfig not found in android/app/build.gradle");
    mod.modResults.contents = contents;
    return mod;
  });
};
