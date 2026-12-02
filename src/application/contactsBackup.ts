import * as DocumentPicker from "expo-document-picker";
import { Directory, File, Paths } from "expo-file-system";
import * as LegacyFileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import {
  applyContactsImport,
  BackupImage,
  ContactsImportEntry,
  ContactsImportFiles,
  ContactsImportResult,
  neededImages,
  previewContactsImport,
  toContactsBackup
} from "../data/contactsBackupRepository";
import { listCounterparties } from "../data/debtRepository";
import { listPaymentQrCodes } from "../data/paymentQrRepository";
import { localDateKey } from "../shared/date";
import { t } from "../i18n";

/** Contacts backup files: export to the share sheet, import from a picked file. */

/** Bigger photos are left out (contact photos are well under 1 MB). */
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

export type ContactsExport = { people: number; photos: number; codes: number; skippedImages: number };

/** Writes every person, with photos and payment QR codes, and opens the share sheet. */
export async function exportContacts(): Promise<ContactsExport> {
  const [people, codes] = await Promise.all([listCounterparties(), listPaymentQrCodes()]);
  if (people.length === 0) throw new Error(t("There are no contacts to back up yet."));
  const avatars = new Map<number, BackupImage>();
  const qr = new Map<number, BackupImage>();
  let skippedImages = 0;
  for (const person of people) {
    if (!person.avatarUri) continue;
    const image = await readImageFile(person.avatarUri);
    if (image) avatars.set(person.id, image);
    else skippedImages += 1;
  }
  for (const code of codes) {
    if (code.payload || !code.imageUri) continue;
    const image = await readImageFile(code.imageUri);
    if (image) qr.set(code.id, image);
    else skippedImages += 1;
  }
  const backup = toContactsBackup(people, codes, { avatars, qr });
  const file = new File(Paths.cache, `iomoney-contacts-${localDateKey().replace(/-/g, "")}.json`);
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(backup));
  if (!file.size) throw new Error(t("The contacts file could not be written."));
  if (!(await Sharing.isAvailableAsync())) throw new Error(t("Sharing is not available on this phone."));
  await Sharing.shareAsync(file.uri, { mimeType: "application/json", dialogTitle: t("Back up contacts") });
  return { people: people.length, photos: avatars.size, codes: backup.people.reduce((sum, person) => sum + person.paymentQr.length, 0), skippedImages };
}

async function readImageFile(uri: string): Promise<BackupImage | null> {
  try {
    const file = new File(uri);
    if (!file.exists || !file.size || file.size > MAX_IMAGE_BYTES) return null;
    const base64 = (await LegacyFileSystem.readAsStringAsync(uri, { encoding: LegacyFileSystem.EncodingType.Base64 })).replace(/\s/g, "");
    return base64 ? { mime: mimeOf(base64), base64 } : null;
  } catch {
    return null;
  }
}

/** From the first bytes: files are named .jpg whatever the address book held. */
function mimeOf(base64: string) {
  if (base64.startsWith("iVBOR")) return "image/png";
  if (base64.startsWith("UklGR")) return "image/webp";
  return "image/jpeg";
}

/** Lets the user pick a contacts backup. Null when cancelled; throws a message when it is not one. */
export async function pickContactsBackup(): Promise<ContactsImportEntry[] | null> {
  // Any type: file managers and chat apps label .json files in many ways.
  const picked = await DocumentPicker.getDocumentAsync({ type: "*/*", copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const file = new File(picked.assets[0].uri);
  try {
    return await previewContactsImport(await file.text());
  } finally {
    try {
      file.delete();
    } catch {
      // The system clears the cache anyway.
    }
  }
}

/** Saves the photos, then imports everything in one go. Nothing is left behind when it fails. */
export async function importContacts(entries: ContactsImportEntry[]): Promise<ContactsImportResult> {
  const written: string[] = [];
  try {
    const ready: Array<ContactsImportEntry & { files: ContactsImportFiles }> = [];
    for (const entry of entries) {
      const needed = await neededImages(entry);
      const files: ContactsImportFiles = { avatarUri: null, qrImages: new Map() };
      if (needed.avatar) files.avatarUri = await writeImageFile("avatars", "cp-import", needed.avatar, written);
      for (const code of needed.codes) {
        const uri = code.image ? await writeImageFile("payment-qr", "qr-import", code.image, written) : null;
        if (uri) files.qrImages.set(code.uid, uri);
      }
      ready.push({ ...entry, files });
    }
    return await applyContactsImport(ready);
  } catch (error) {
    for (const uri of written) {
      try {
        new File(uri).delete();
      } catch {
        // A leftover photo is harmless.
      }
    }
    throw error;
  }
}

async function writeImageFile(folderName: string, prefix: string, image: BackupImage, written: string[]) {
  const folder = new Directory(Paths.document, folderName);
  if (!folder.exists) folder.create({ intermediates: true });
  const extension = image.mime === "image/png" ? "png" : image.mime === "image/webp" ? "webp" : "jpg";
  const target = new File(folder, `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`);
  try {
    await LegacyFileSystem.writeAsStringAsync(target.uri, image.base64, { encoding: LegacyFileSystem.EncodingType.Base64 });
    written.push(target.uri);
    return target.uri;
  } catch {
    return null; // the person is still imported, without this picture
  }
}
