import * as Contacts from "expo-contacts";
import { Directory, File, Paths } from "expo-file-system";
import { ContactSnapshot } from "../data/contactsRepository";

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
  const contact = await Contacts.getContactByIdAsync(contactId, [
    Contacts.Fields.Name,
    Contacts.Fields.PhoneNumbers,
    Contacts.Fields.Emails,
    Contacts.Fields.Image
  ]);
  if (!contact) return null;
  return snapshotOf(contact, copyPhoto(contactId, contact.image?.uri ?? null));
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
    emails: (contact.emails ?? []).map((email) => email.email ?? "").filter(Boolean),
    avatarUri
  };
}

/** Copies the contact photo into the app (the address book's own uri can change or vanish). */
function copyPhoto(contactId: string, sourceUri: string | null) {
  if (!sourceUri) return null;
  try {
    const folder = new Directory(Paths.document, "avatars");
    if (!folder.exists) folder.create({ intermediates: true });
    const target = new File(folder, `cp-${contactId.replace(/[^\w-]/g, "_")}-${Date.now()}.jpg`);
    new File(sourceUri).copy(target);
    return target.uri;
  } catch {
    return null;
  }
}
