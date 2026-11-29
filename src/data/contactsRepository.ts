import { Counterparty, DebtSummary } from "../domain/types";
import { formatVnd } from "../shared/format";
import { database } from "./database";
import { listCounterparties } from "./debtRepository";
import { recordUndoItemInside } from "./maintenanceRepository";

/**
 * People and their phone contacts. Only people the user links are stored (never the whole
 * address book), and only on this phone: contact ids and photos are not exported.
 * The name the user gave a person is never overwritten from contacts; only the phone
 * number, email and photo follow the contact.
 */

/** Just the contact fields IOMoney keeps (a subset of an expo-contacts contact). */
export type ContactSnapshot = {
  id: string;
  name: string;
  phones: Array<{ label: string; number: string }>;
  emails: string[];
  /** Photo already copied into the app's storage, if the contact has one. */
  avatarUri: string | null;
};

// ---------------------------------------------------------------------------
// Matching
// ---------------------------------------------------------------------------

/** Lowercase, Vietnamese marks removed (đ -> d), single spaces. */
export function normalizeName(name: string) {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Digits only; +84 / 84 at the start becomes 0. */
export function normalizePhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("84") && digits.length >= 11) return `0${digits.slice(2)}`;
  return digits;
}

const VN_MOBILE = /^0(3|5|7|8|9)\d{8}$/;

/** Mobile label first, then the first Vietnamese mobile number, then the first number. */
export function pickPrimaryPhone(phones: ContactSnapshot["phones"]) {
  if (phones.length === 0) return "";
  const mobile = phones.find((phone) => /mobile|di dong|di động|cell/i.test(phone.label));
  if (mobile) return mobile.number.trim();
  const vn = phones.find((phone) => VN_MOBILE.test(normalizePhone(phone.number)));
  return (vn ?? phones[0]).number.trim();
}

export type ContactMatch =
  | { status: "sure"; counterparty: Counterparty; reason: "phone" | "name" }
  | { status: "suggest"; candidates: Counterparty[] }
  | { status: "choose"; candidates: Counterparty[] }
  | { status: "new" };

/**
 * 1. Same phone number: sure. 2. Same normalized name, one person: sure.
 * 3. Name contains / same given name (last word): only a suggestion.
 * 4. Same name, several people: the user chooses.
 */
export function matchContact(contact: ContactSnapshot, people: Counterparty[]): ContactMatch {
  const phones = new Set(contact.phones.map((phone) => normalizePhone(phone.number)).filter((phone) => phone.length >= 8));
  const byPhone = people.find((person) => person.phone && phones.has(normalizePhone(person.phone)));
  if (byPhone) return { status: "sure", counterparty: byPhone, reason: "phone" };
  const name = normalizeName(contact.name);
  if (!name) return { status: "new" };
  const sameName = people.filter((person) => normalizeName(person.name) === name);
  if (sameName.length === 1) return { status: "sure", counterparty: sameName[0], reason: "name" };
  if (sameName.length > 1) return { status: "choose", candidates: sameName };
  const givenName = name.split(" ").pop() ?? name;
  const similar = people.filter((person) => {
    const other = normalizeName(person.name);
    return other.includes(name) || name.includes(other) || (other.split(" ").pop() ?? other) === givenName;
  });
  return similar.length > 0 ? { status: "suggest", candidates: similar } : { status: "new" };
}

// ---------------------------------------------------------------------------
// Linking
// ---------------------------------------------------------------------------

/** The contact is already linked to someone else; the caller may offer to merge. */
export class ContactLinkedElsewhereError extends Error {
  constructor(public readonly other: Counterparty) {
    super(`This contact is already linked to ${other.name}.`);
    this.name = "ContactLinkedElsewhereError";
  }
}

/** Links a contact to a person: phone (primary), email and photo; the name stays. */
export async function linkContact(counterpartyId: number, contact: ContactSnapshot) {
  const db = await database();
  const other = await db.getFirstAsync<{ id: number }>(
    "SELECT id FROM counterparties WHERE contact_id = ? AND id <> ? AND deleted_at IS NULL",
    [contact.id, counterpartyId]
  );
  if (other) {
    const people = await listCounterparties();
    const person = people.find((item) => item.id === other.id);
    if (person) throw new ContactLinkedElsewhereError(person);
  }
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE counterparties
     SET contact_id = ?, phone = ?, email = ?, avatar_uri = COALESCE(?, avatar_uri), contact_synced_at = ?, updated_at = ?
     WHERE id = ?`,
    [contact.id, pickPrimaryPhone(contact.phones), contact.emails[0] ?? "", contact.avatarUri, now, now, counterpartyId]
  );
}

/** A new person from a contact (name taken from the contact the first time only). */
export async function createPersonFromContact(contact: ContactSnapshot) {
  const db = await database();
  const now = new Date().toISOString();
  const taken = await db.getFirstAsync<{ id: number }>("SELECT id FROM counterparties WHERE contact_id = ? AND deleted_at IS NULL", [contact.id]);
  if (taken) return taken.id;
  const result = await db.runAsync(
    `INSERT INTO counterparties (uid, name, type, phone, email, note, contact_id, avatar_uri, contact_synced_at, created_at, updated_at, deleted_at)
     VALUES (?, ?, 'person', ?, ?, '', ?, ?, ?, ?, ?, NULL)`,
    [makeUid(), contact.name.trim() || "Contact", pickPrimaryPhone(contact.phones), contact.emails[0] ?? "", contact.id, contact.avatarUri, now, now, now]
  );
  return Number(result.lastInsertRowId);
}

/**
 * Refreshes a linked person from their contact. `contact === null` means it is gone from
 * the address book: what was stored stays, only the link is dropped. Returns whether the
 * contact still exists.
 */
export async function refreshFromContact(counterpartyId: number, contact: ContactSnapshot | null, keepPhone?: string) {
  const db = await database();
  const now = new Date().toISOString();
  if (!contact) {
    await db.runAsync("UPDATE counterparties SET contact_id = NULL, contact_synced_at = ?, updated_at = ? WHERE id = ?", [now, now, counterpartyId]);
    return false;
  }
  // Keep the number the user chose for messages if the contact still has it.
  const stillThere = keepPhone && contact.phones.some((phone) => normalizePhone(phone.number) === normalizePhone(keepPhone));
  await db.runAsync(
    `UPDATE counterparties
     SET phone = ?, email = ?, avatar_uri = COALESCE(?, avatar_uri), contact_synced_at = ?, updated_at = ?
     WHERE id = ?`,
    [stillThere ? keepPhone : pickPrimaryPhone(contact.phones), contact.emails[0] ?? "", contact.avatarUri, now, now, counterpartyId]
  );
  return true;
}

export async function setPersonPhone(counterpartyId: number, phone: string) {
  const db = await database();
  const now = new Date().toISOString();
  await db.runAsync("UPDATE counterparties SET phone = ?, updated_at = ? WHERE id = ?", [phone.trim(), now, counterpartyId]);
}

/** Unlinks a person from their contact and forgets the photo. Returns the photo to delete. */
export async function unlinkContact(counterpartyId: number) {
  const db = await database();
  const row = await db.getFirstAsync<{ avatar_uri: string | null }>("SELECT avatar_uri FROM counterparties WHERE id = ?", [counterpartyId]);
  await db.runAsync("UPDATE counterparties SET contact_id = NULL, avatar_uri = NULL, updated_at = ? WHERE id = ?", [new Date().toISOString(), counterpartyId]);
  return row?.avatar_uri ?? null;
}

export async function markReminded(counterpartyId: number) {
  const db = await database();
  await db.runAsync("UPDATE counterparties SET last_reminded_at = ? WHERE id = ?", [new Date().toISOString(), counterpartyId]);
}

/** Linked people (for "Refresh all"). */
export async function listLinkedPeople() {
  return (await listCounterparties()).filter((person) => person.contactId);
}

/**
 * "Clear contact data": phone, email, photo and contact link of every person are removed;
 * people and debts stay. Returns the photo files to delete.
 */
export async function clearContactData() {
  const db = await database();
  const photos = (await db.getAllAsync<{ avatar_uri: string }>("SELECT avatar_uri FROM counterparties WHERE avatar_uri IS NOT NULL")).map((row) => row.avatar_uri);
  await db.runAsync(
    "UPDATE counterparties SET phone = '', email = '', avatar_uri = NULL, contact_id = NULL, contact_synced_at = NULL, updated_at = ?",
    [new Date().toISOString()]
  );
  return photos;
}

/**
 * Merges `fromId` into `intoId`: the debts move over and `fromId` goes to Trash. Ledger
 * rows are untouched (they show the person of their debt). Undo moves everything back.
 */
export async function mergePeople(fromId: number, intoId: number) {
  if (fromId === intoId) return;
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const from = await db.getFirstAsync<
      Record<string, unknown> & { id: number; name: string; contact_id: string | null; phone: string; email: string; avatar_uri: string | null; last_reminded_at: string | null }
    >(
      "SELECT * FROM counterparties WHERE id = ? AND deleted_at IS NULL",
      [fromId]
    );
    const into = await db.getFirstAsync<{ id: number; name: string; phone: string; email: string; contact_id: string | null; avatar_uri: string | null; last_reminded_at: string | null }>(
      "SELECT id, name, phone, email, contact_id, avatar_uri, last_reminded_at FROM counterparties WHERE id = ? AND deleted_at IS NULL",
      [intoId]
    );
    if (!from || !into) throw new Error("Person not found.");
    const debtIds = (await db.getAllAsync<{ id: number }>("SELECT id FROM debts WHERE counterparty_id = ?", [fromId])).map((row) => row.id);
    await recordUndoItemInside(db, {
      action: "update",
      targetType: "counterparty_merge",
      targetId: fromId,
      label: `Merged ${from.name} into ${into.name}`,
      payload: { mergedPerson: from, intoId, debtIds, intoBefore: into }
    });
    await db.runAsync("UPDATE debts SET counterparty_id = ?, updated_at = ? WHERE counterparty_id = ?", [intoId, now, fromId]);
    // Keep details the target lacks.
    await db.runAsync(
      `UPDATE counterparties
       SET phone = CASE WHEN phone = '' THEN ? ELSE phone END,
           email = CASE WHEN email = '' THEN ? ELSE email END,
           contact_id = COALESCE(contact_id, ?),
           avatar_uri = COALESCE(avatar_uri, ?),
           last_reminded_at = CASE WHEN last_reminded_at IS NULL OR (? IS NOT NULL AND ? > last_reminded_at) THEN ? ELSE last_reminded_at END,
           updated_at = ?
       WHERE id = ?`,
      [from.phone, from.email, from.contact_id, from.avatar_uri, from.last_reminded_at ?? null, from.last_reminded_at ?? null, from.last_reminded_at ?? null, now, intoId]
    );
    await db.runAsync("UPDATE counterparties SET contact_id = NULL, deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, fromId]);
  });
}

// ---------------------------------------------------------------------------
// Reminder message
// ---------------------------------------------------------------------------

export const REMINDER_TEMPLATE_SETTING = "debtReminderTemplate";

export const DEFAULT_REMINDER_TEMPLATE_VI =
  "Chào {ten}, mình nhắn nhẹ về khoản {tong} bạn còn nợ mình:\n{cac_khoan}\n{han_tra}Khi nào tiện bạn chuyển giúp mình nhé. Cảm ơn bạn nhiều!";

export const REMINDER_VARIABLES = ["{ten}", "{tong}", "{cac_khoan}", "{han_tra}"] as const;

export async function getReminderTemplate() {
  const db = await database();
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = ?", [REMINDER_TEMPLATE_SETTING]);
  return row?.value?.trim() ? row.value : DEFAULT_REMINDER_TEMPLATE_VI;
}

export async function setReminderTemplate(template: string) {
  const db = await database();
  await db.runAsync(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [REMINDER_TEMPLATE_SETTING, template.trim() === DEFAULT_REMINDER_TEMPLATE_VI ? "" : template, new Date().toISOString()]
  );
}

/** What a person owes the user right now, net of what the user owes them. */
export function netOwedBy(debts: DebtSummary[]) {
  const theyOwe = debts.filter((debt) => debt.direction === "they_owe_me" && debt.remainingAmount > 0);
  const iOwe = debts.filter((debt) => debt.direction === "i_owe_them" && debt.remainingAmount > 0);
  const owed = theyOwe.reduce((sum, debt) => sum + debt.remainingAmount, 0);
  const offset = iOwe.reduce((sum, debt) => sum + debt.remainingAmount, 0);
  return { theyOwe, owed, offset, net: owed - offset };
}

/**
 * Fills the template:
 * {ten} name, {tong} net still owed, {cac_khoan} one line per open debt they owe
 * ("- note or category (dd/MM): left"), plus a line taking off what the user owes them;
 * {han_tra} "Hạn gần nhất: dd/MM." and a new line, or nothing when no due date.
 */
export function renderReminder(template: string, personName: string, debts: DebtSummary[]) {
  const { theyOwe, offset, net } = netOwedBy(debts);
  const lines = theyOwe.map((debt) => `- ${debt.note || debt.category || "Khoản nợ"} (${debt.date.slice(0, 5)}): ${formatVnd(debt.remainingAmount)}`);
  if (offset > 0) lines.push(`- Trừ khoản mình nợ bạn: -${formatVnd(offset)}`);
  const dueDates = theyOwe.map((debt) => debt.dueDate).filter(Boolean).sort((a, b) => dateKey(a).localeCompare(dateKey(b)));
  const due = dueDates.length > 0 ? `Hạn gần nhất: ${dueDates[0].slice(0, 5)}.\n` : "";
  return template
    .split("{ten}")
    .join(personName)
    .split("{tong}")
    .join(formatVnd(net))
    .split("{cac_khoan}")
    .join(lines.join("\n"))
    .split("{han_tra}")
    .join(due);
}

function dateKey(date: string) {
  const [day, month, year] = date.split("/");
  return `${year}-${month}-${day}`;
}

function makeUid() {
  return `party-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
