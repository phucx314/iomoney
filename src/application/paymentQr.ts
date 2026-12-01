import { Directory, File, Paths } from "expo-file-system";
// content:// uris (what the photo picker and camera may hand back on Android) cannot be read by
// the new File API; the legacy copyAsync opens them through the ContentResolver.
import * as LegacyFileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import * as Sharing from "expo-sharing";

/**
 * Payment QR images (VietQR, bank, MoMo screenshots): picked from the photo library or taken
 * with the camera, then copied into the app's own folder so they survive the original being
 * deleted. expo-image-picker is already part of the app (profile photo) and declares the camera
 * permission itself, so nothing new is needed natively.
 */

const FOLDER = "payment-qr";

export type QrSource = "library" | "camera";

/** Picks a QR image and copies it into the app. Null when cancelled or not allowed. */
export async function pickPaymentQrImage(source: QrSource): Promise<string | null> {
  if (source === "camera") {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error("camera-denied");
  }
  // No cropping: a QR code must stay whole.
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], allowsEditing: false, quality: 1 };
  const result = source === "camera" ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets?.[0]?.uri) return null;
  return copyIntoApp(result.assets[0].uri);
}

async function copyIntoApp(sourceUri: string) {
  const folder = new Directory(Paths.document, FOLDER);
  if (!folder.exists) folder.create({ intermediates: true });
  const extension = /\.png($|\?)/i.test(sourceUri) ? "png" : "jpg";
  const target = new File(folder, `qr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`);
  await LegacyFileSystem.copyAsync({ from: sourceUri, to: target.uri });
  if (!target.exists || !target.size) throw new Error("empty image");
  return target.uri;
}

/** Shares the QR image (Zalo, bank app, Save to Files / Photos...). */
export async function sharePaymentQr(imageUri: string, title: string) {
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(imageUri, { mimeType: imageUri.endsWith(".png") ? "image/png" : "image/jpeg", dialogTitle: title });
  return true;
}

/** Deletes QR image copies no live QR code refers to (deleted codes, failed adds). */
export function prunePaymentQrImages(inUse: string[]) {
  try {
    const folder = new Directory(Paths.document, FOLDER);
    if (!folder.exists) return;
    const keep = new Set(inUse);
    for (const item of folder.list()) {
      if (item instanceof File && item.name.startsWith("qr-") && !keep.has(item.uri)) item.delete();
    }
  } catch (error) {
    if (__DEV__) console.warn("[payment-qr] cleanup failed:", error instanceof Error ? error.message : error);
  }
}
