import * as Contacts from "expo-contacts";
import { Directory, File, Paths } from "expo-file-system";
// The new File API cannot read content:// uris (File.copy goes through java.io.File and throws
// for them). Android contact photos are always content://com.android.contacts/... uris, so
// photos are copied with the legacy copyAsync, which opens them through the ContentResolver.
import * as LegacyFileSystem from "expo-file-system/legacy";
import { ContactSnapshot } from "../data/contactsRepository";
import { unusedFileNames } from "../shared/unusedFiles";

/**
 * The phone's address book, read only, and only when the user taps something that needs
 * it. Nothing is sent anywhere: picked details go into the local database, photos into the
 * app's own folder.
 */

export type ContactsAccess = "granted" | "ask" | "blocked";

/** "ask" = show our explanation first, then the system prompt. "blocked" = only Settings can allow it now. */
export async function contactsAccess(): Promise<ContactsAccess> {
  const current = await Contacts.getPermissionsAsync();
  if (current.granted) return "granted";
  return current.canAskAgain ? "ask" : "blocked";
}

export async function requestContactsAccess(): Promise<ContactsAccess> {
  const result = await Contacts.requestPermissionsAsync();
  if (result.granted) return "granted";
  return result.canAskAgain ? "ask" : "blocked";
}

/** System contact picker. Null when cancelled. */
export async function pickContact(): Promise<ContactSnapshot | null> {
  const picked = await Contacts.presentContactPickerAsync();
  if (!picked?.id) return null;
  return (await readContact(picked.id)) ?? snapshotOf(picked, null);
}

/** Latest details of a contact, or null when it is no longer in the address book. */
export async function readContact(contactId: string): Promise<ContactSnapshot | null> {
  // On Android, expo-contacts returns both photo fields under `image`: with RawImage it is the
  // full photo (PHOTO_URI, ".../display_photo") when there is one, otherwise the thumbnail
  // (PHOTO_THUMBNAIL_URI, ".../photo"). This is the aggregated contact's photo: Android picks
  // it from whichever linked account (Google, Samsung, SIM, WhatsApp, Zalo...) has one.
  const contact = await Contacts.getContactByIdAsync(contactId, [
    Contacts.Fields.Name,
    Contacts.Fields.PhoneNumbers,
    Contacts.Fields.Emails,
    Contacts.Fields.Image,
    Contacts.Fields.RawImage,
    Contacts.Fields.ImageAvailable
  ]);
  if (!contact) return null;
  return snapshotOf(contact, await copyContactPhoto(contact));
}

/** Every contact with a name (no photos: those are copied only for people the user links). */
export async function listAllContacts(): Promise<ContactSnapshot[]> {
  const { data } = await Contacts.getContactsAsync({
    fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers, Contacts.Fields.Emails],
    sort: Contacts.SortTypes.FirstName
  });
  return data.filter((contact) => contact.id && contact.name).map((contact) => snapshotOf(contact, null));
}

export function deletePhoto(uri: string | null | undefined) {
  if (!uri) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // A leftover photo is harmless.
  }
}

function snapshotOf(contact: Contacts.ExistingContact, avatarUri: string | null): ContactSnapshot {
  return {
    id: contact.id ?? "",
    name: contact.name ?? [contact.firstName, contact.lastName].filter(Boolean).join(" "),
    phones: (contact.phoneNumbers ?? []).filter((phone) => phone.number).map((phone) => ({ label: phone.label ?? "", number: phone.number ?? "" })),
    // The email marked primary on the phone first, then the others; no duplicates.
    emails: [...new Set(
      [...(contact.emails ?? [])]
        .sort((a, b) => Number(Boolean(b.isPrimary)) - Number(Boolean(a.isPrimary)))
        .map((email) => (email.email ?? "").trim())
        .filter(Boolean)
    )],
    avatarUri
  };
}

/**
 * Copies the contact photo into the app's own folder (the address book's uri can change or
 * vanish). Tries the full photo, then the thumbnail; returns null when the contact has no
 * photo or none of them can be read.
 */
async function copyContactPhoto(contact: Contacts.ExistingContact) {
  const contactId = contact.id ?? "";
  const candidates: string[] = [];
  if (contact.image?.uri) candidates.push(contact.image.uri);
  if (contact.rawImage?.uri) candidates.push(contact.rawImage.uri);
  if (candidates.length === 0 && !contact.imageAvailable) return null;
  // The thumbnail is only returned when RawImage is not asked for: fetch it as the fallback.
  try {
    const thumb = await Contacts.getContactByIdAsync(contactId, [Contacts.Fields.Image]);
    if (thumb?.image?.uri) candidates.push(thumb.image.uri);
  } catch (error) {
    logPhotoError("thumbnail lookup", contactId, error);
  }
  for (const uri of [...new Set(candidates)]) {
    const copied = await copyPhotoFrom(contactId, uri);
    if (copied) return copied;
  }
  return null;
}

async function copyPhotoFrom(contactId: string, sourceUri: string) {
  const safeId = contactId.replace(/[^\w-]/g, "_");
  let target: File | null = null;
  try {
    const folder = new Directory(Paths.document, "avatars");
    if (!folder.exists) folder.create({ intermediates: true });
    // A new name each time, so a changed photo is not served from the image cache.
    target = new File(folder, `cp-${safeId}-${Date.now()}.jpg`);
    await LegacyFileSystem.copyAsync({ from: sourceUri, to: target.uri });
    if (!target.exists || !target.size) throw new Error("empty photo file");
    return target.uri;
  } catch (error) {
    logPhotoError(sourceUri, contactId, error);
    try {
      if (target?.exists) target.delete();
    } catch {
      // Nothing more to clean.
    }
    return null;
  }
}

/**
 * Deletes contact photo copies ("cp-*") that no person refers to any more (each refresh saves
 * a new copy). `inUse` must include people in Trash, so Undo still finds their photo. Compared by
 * file name; the newest copies are left alone (shared/unusedFiles.ts).
 */
export function pruneContactPhotos(inUse: string[]) {
  try {
    const folder = new Directory(Paths.document, "avatars");
    if (!folder.exists) return;
    const files = folder.list().filter((item): item is File => item instanceof File);
    const unused = new Set(unusedFileNames(files.map((item) => item.name), inUse, "cp-"));
    for (const item of files) if (unused.has(item.name)) item.delete();
  } catch (error) {
    logPhotoError("cleanup", "-", error);
  }
}

function logPhotoError(step: string, contactId: string, error: unknown) {
  if (__DEV__) console.warn(`[contacts] photo copy failed (${step}) for contact ${contactId}:`, error instanceof Error ? error.message : error);
}
