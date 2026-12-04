import * as Clipboard from "expo-clipboard";
import { scanFromURLAsync } from "expo-camera";
import { Directory, File, Paths } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import * as Sharing from "expo-sharing";
import type { RefObject } from "react";
import type { View } from "react-native";
import { captureRef, releaseCapture } from "react-native-view-shot";
import {
  convertPaymentQrImage,
  listPaymentQrImagesInUse,
  listUnreadPaymentQrImages,
  markPaymentQrImageUnreadable,
  relinkPaymentQrImage
} from "../data/paymentQrRepository";
import { AccountTextRead, readAccountText } from "../domain/accountText";
import { ParsedQr, paymentQrDraft, rankPaymentQrs, singlePaymentQr } from "../domain/vietqr";
import { fileBaseName, unusedFileNames } from "../shared/unusedFiles";
import { readAccountInPicture, TextModelLoadingError } from "./textReader";

/**
 * Payment QR codes: read from a photo (expo-camera's scanner, on the phone) or live with the
 * camera. A picture without a usable QR has its text read for an account instead (textReader.ts).
 * Only what was read is kept, never the photo. Codes are shared as a PNG of the card drawn on screen.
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

/**
 * What a picture holds: its payment codes, and only when none of them is usable, what its text says
 * about an account (null when the text could not be read, e.g. a build without the reader).
 * textLoading: the text was not read because Google Play is still downloading the text model.
 */
export type PictureRead = { codes: ParsedQr[]; text: AccountTextRead | null; textLoading: boolean };

async function readPicture(uri: string): Promise<PictureRead> {
  let codes: ParsedQr[] = [];
  let scanError: unknown = null;
  try {
    codes = await readQrImage(uri);
  } catch (error) {
    scanError = error;
  }
  if (codes.some((code) => code.kind !== "damaged")) return { codes, text: null, textLoading: false };
  let text: AccountTextRead | null = null;
  let textLoading = false;
  try {
    text = await readAccountInPicture(uri);
  } catch (error) {
    if (!(error instanceof TextModelLoadingError)) throw error;
    textLoading = true;
  }
  if (scanError && !text) throw scanError;
  return { codes, text, textLoading };
}

/** Lets the user pick a photo and reads it. Null when cancelled. */
export async function pickQrFromPhotos(): Promise<PictureRead | null> {
  // No cropping: a QR code must stay whole.
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: false, quality: 1 });
  const uri = result.canceled ? null : result.assets?.[0]?.uri;
  if (!uri) return null;
  try {
    return await readPicture(uri);
  } finally {
    dropCachedCopy(uri);
  }
}

/** Reads a photo the camera just took into the cache, then deletes it. */
export async function readCameraPicture(uri: string): Promise<PictureRead> {
  try {
    return await readPicture(uri);
  } finally {
    dropCachedCopy(uri);
  }
}

/** What the copied text says about an account; null when no text is copied. */
export async function readCopiedAccount(): Promise<AccountTextRead | null> {
  const text = await Clipboard.getStringAsync();
  // A long copied page is cut: an account is near the start of a message anyway.
  return text.trim() ? readAccountText(text.slice(0, 4000)) : null;
}

/** The picker leaves a full-size copy in the app's cache. */
function dropCachedCopy(uri: string) {
  try {
    if (uri.startsWith(Paths.cache.uri)) new File(uri).delete();
  } catch {
    // The system clears the cache anyway.
  }
}

/**
 * Where an old screenshot is now: its stored uri, or the file of that name in the screenshot
 * folder (the stored path may be spelled differently or come from another install). Null when gone.
 */
function findOldImage(storedUri: string) {
  try {
    if (new File(storedUri).exists) return storedUri;
  } catch {
    // Not a path this phone understands: looked up by name below.
  }
  const name = fileBaseName(storedUri);
  if (!name) return null;
  const file = new File(new Directory(Paths.document, OLD_IMAGE_FOLDER), name);
  return file.exists ? file.uri : null;
}

/** Reads an old screenshot into its row. False when it has no single readable payment code. */
export async function readOldPaymentQrImage(id: number, imageUri: string): Promise<boolean> {
  const code = singlePaymentQr(await readQrImage(findOldImage(imageUri) ?? imageUri));
  const draft = code ? paymentQrDraft(code) : null;
  if (!draft) return false;
  await convertPaymentQrImage(id, { payload: draft.payload, bankId: draft.bankId, accountNumber: draft.accountNumber, accountName: draft.accountName });
  return true;
}

/**
 * Screenshots saved by versions before 2.9: each is read once. A read code replaces its image
 * (then deleted); one that cannot be read keeps its image. A row is only marked unreadable after its
 * image was really scanned: a missing file or a phone that cannot scan is tried again later. Returns how many were read.
 */
export async function convertOldPaymentQrImages(): Promise<number> {
  const rows = await listUnreadPaymentQrImages();
  let converted = 0;
  for (const row of rows) {
    try {
      const uri = findOldImage(row.image_uri);
      if (!uri) continue;
      if (uri !== row.image_uri) await relinkPaymentQrImage(row.id, uri);
      if (await readOldPaymentQrImage(row.id, uri)) converted += 1;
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
    // Throws (and nothing is deleted) when the list cannot be read.
    const inUse = await listPaymentQrImagesInUse();
    const files = folder.list().filter((item): item is File => item instanceof File);
    const unused = new Set(unusedFileNames(files.map((item) => item.name), inUse, "qr-"));
    for (const item of files) if (unused.has(item.name)) item.delete();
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
  await Sharing.shareAsync(await captureQrCard(card), { mimeType: "image/png", dialogTitle: title });
  return true;
}

/** The QR card as a PNG in the cache. */
export async function captureQrCard(card: RefObject<View | null>) {
  const uri = await captureRef(card, { format: "png", quality: 1, result: "tmpfile", fileName: "iomoney-qr" });
  return uri.startsWith("file://") ? uri : `file://${uri}`;
}

/** Deletes a picture made by captureQrCard. */
export function dropQrCapture(uri: string) {
  try {
    releaseCapture(uri);
  } catch {
    // The system clears the cache anyway.
  }
}

/** Where an old screenshot is now, even if its stored path is out of date. */
export function oldQrImageUri(storedUri: string) {
  return findOldImage(storedUri) ?? storedUri;
}

export function copyAccountNumber(accountNumber: string) {
  return Clipboard.setStringAsync(accountNumber);
}

/** Deletes a camera photo that will not be read. */
export function dropCameraPicture(uri: string) {
  dropCachedCopy(uri);
}
