import * as Clipboard from "expo-clipboard";
import { scanFromURLAsync } from "expo-camera";
import { Directory, File, Paths } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import * as Sharing from "expo-sharing";
import type { RefObject } from "react";
import type { View } from "react-native";
import { captureRef } from "react-native-view-shot";
import {
  convertPaymentQrImage,
  listPaymentQrImagesInUse,
  listUnreadPaymentQrImages,
  markPaymentQrImageUnreadable
} from "../data/paymentQrRepository";
import { ParsedQr, paymentQrDraft, rankPaymentQrs, singlePaymentQr } from "../domain/vietqr";

/**
 * Payment QR codes: read from a photo (expo-camera's scanner, on the phone) or live with the
 * camera. Only the text inside the code is kept, never the photo. Codes are shared as a PNG of the
 * card drawn on screen.
 */

/** Where versions before 2.9 kept QR screenshots. */
const OLD_IMAGE_FOLDER = "payment-qr";

/** The phone cannot scan images (no Google Play services): the live camera cannot either. */
export class QrScannerUnavailableError extends Error {}

/** Payment codes in an image file, the most useful first. Empty when there is none. */
async function readQrImage(uri: string): Promise<ParsedQr[]> {
  try {
    const results = await scanFromURLAsync(uri, ["qr"]);
    return rankPaymentQrs(results.map((result) => result.data ?? ""));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/ML ?Kit|Play Services/i.test(message)) throw new QrScannerUnavailableError(message);
    throw error;
  }
}

/** Lets the user pick a photo and reads the codes in it. Null when cancelled. */
export async function pickQrFromPhotos(): Promise<ParsedQr[] | null> {
  // No cropping: a QR code must stay whole.
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: false, quality: 1 });
  const uri = result.canceled ? null : result.assets?.[0]?.uri;
  if (!uri) return null;
  try {
    return await readQrImage(uri);
  } finally {
    dropCachedCopy(uri);
  }
}

/** The picker leaves a full-size copy in the app's cache. */
function dropCachedCopy(uri: string) {
  try {
    if (uri.startsWith(Paths.cache.uri)) new File(uri).delete();
  } catch {
    // The system clears the cache anyway.
  }
}

/** Reads an old screenshot into its row. False when it has no single readable payment code. */
export async function readOldPaymentQrImage(id: number, imageUri: string): Promise<boolean> {
  const code = singlePaymentQr(await readQrImage(imageUri));
  const draft = code ? paymentQrDraft(code) : null;
  if (!draft) return false;
  await convertPaymentQrImage(id, { payload: draft.payload, bankId: draft.bankId, accountNumber: draft.accountNumber, accountName: draft.accountName });
  return true;
}

/**
 * Screenshots saved by versions before 2.9: each is read once. A read code replaces its image
 * (then deleted); one that cannot be read keeps its image. Nothing is marked when the phone cannot
 * scan at all, so it is tried again later. Returns how many were read.
 */
export async function convertOldPaymentQrImages(): Promise<number> {
  const rows = await listUnreadPaymentQrImages();
  let converted = 0;
  for (const row of rows) {
    try {
      if (!new File(row.image_uri).exists) await markPaymentQrImageUnreadable(row.id);
      else if (await readOldPaymentQrImage(row.id, row.image_uri)) converted += 1;
      else await markPaymentQrImageUnreadable(row.id);
    } catch (error) {
      if (error instanceof QrScannerUnavailableError) return converted;
      // This image could not be opened now: tried again next time.
    }
  }
  if (converted > 0) await tidyOldPaymentQrImages();
  return converted;
}

/** Deletes the screenshots no row needs any more (rows in Trash keep theirs). */
export async function tidyOldPaymentQrImages() {
  try {
    const folder = new Directory(Paths.document, OLD_IMAGE_FOLDER);
    if (!folder.exists) return;
    const keep = new Set(await listPaymentQrImagesInUse());
    for (const item of folder.list()) {
      if (item instanceof File && item.name.startsWith("qr-") && !keep.has(item.uri)) item.delete();
    }
  } catch (error) {
    if (__DEV__) console.warn("[payment-qr] cleanup failed:", error instanceof Error ? error.message : error);
  }
}

/** Shares an old screenshot that could not be read (Zalo, bank app, Save to Files / Photos...). */
export async function shareQrImage(imageUri: string, title: string) {
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(imageUri, { mimeType: imageUri.endsWith(".png") ? "image/png" : "image/jpeg", dialogTitle: title });
  return true;
}

/** Shares the QR card as it is drawn on screen, as a PNG. */
export async function shareQrCard(card: RefObject<View | null>, title: string) {
  if (!(await Sharing.isAvailableAsync())) return false;
  const uri = await captureRef(card, { format: "png", quality: 1, result: "tmpfile", fileName: "iomoney-qr" });
  await Sharing.shareAsync(uri.startsWith("file://") ? uri : `file://${uri}`, { mimeType: "image/png", dialogTitle: title });
  return true;
}

export function copyAccountNumber(accountNumber: string) {
  return Clipboard.setStringAsync(accountNumber);
}
