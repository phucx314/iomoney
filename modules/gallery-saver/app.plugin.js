const { withAndroidManifest, withInfoPlist } = require("expo/config-plugins");

const WRITE = "android.permission.WRITE_EXTERNAL_STORAGE";

/**
 * Saving a picture only needs the storage permission up to Android 9 (API 28). Libraries
 * (expo-image-picker, expo-file-system) declare it without a limit; they do not use it here on
 * later versions. The attribute is replaced, so the app's own limit wins when manifests are merged.
 */
module.exports = function withGallerySaver(config, { savePhotosPermission }) {
  config = withAndroidManifest(config, (mod) => {
    const { manifest } = mod.modResults;
    manifest.$["xmlns:tools"] = "http://schemas.android.com/tools";
    const others = (manifest["uses-permission"] ?? []).filter((item) => item.$["android:name"] !== WRITE);
    const limited = { $: { "android:name": WRITE, "android:maxSdkVersion": "28", "tools:replace": "android:maxSdkVersion" } };
    manifest["uses-permission"] = [...others, limited];
    return mod;
  });
  return withInfoPlist(config, (mod) => {
    mod.modResults.NSPhotoLibraryAddUsageDescription = savePhotosPermission;
    return mod;
  });
};
