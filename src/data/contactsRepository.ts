import { Counterparty, DebtSummary } from "../domain/types";
import { netOwedBy, normalizeName, normalizePhone } from "../domain/people";
import { currentLanguage, Language, t } from "../i18n";
import { formatVndIn } from "../shared/format";
import { database } from "./database";
import { listCounterparties } from "./debtRepository";
import { categoryLabel } from "../domain/category";
import { recordUndoItemInside } from "./maintenanceRepository";
import { movePaymentQrCodesInside } from "./paymentQrRepository";
import { moveSubscriptionMembersInside } from "./subscriptionRepository";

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
  /** Main email first (the one marked primary on the phone), then the others. */
  emails: string[];
  /** Photo already copied into the app's storage, if the contact has one. */
  avatarUri: string | null;
};

// ---------------------------------------------------------------------------
// Matching
// ---------------------------------------------------------------------------

// Shared with the UI (domain/people.ts); re-exported here for existing callers.
export { canRemind, nameDisambiguators, netOwedBy, netOwedToMe, normalizeName, normalizePhone, personLabel } from "../domain/people";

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
  /** differentPhone: same name but both have a phone and the phones differ (likely another person). */
  | { status: "suggest"; candidates: Counterparty[]; differentPhone?: boolean }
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
  if (sameName.length === 1) {
    // Two people called Minh with different numbers are two people: never link by name then.
    // (A phone match was checked above, so a phone on both sides here means they differ.)
    if (phones.size > 0 && normalizePhone(sameName[0].phone ?? "").length >= 8) {
      return { status: "suggest", candidates: sameName, differentPhone: true };
    }
    return { status: "sure", counterparty: sameName[0], reason: "name" };
  }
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
    super(t("This contact is already linked to {{name}}.", { name: other.name }));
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
     SET contact_id = ?, phone = ?, ${EMAIL_FROM_CONTACT}, avatar_uri = COALESCE(?, avatar_uri), contact_synced_at = ?, updated_at = ?
     WHERE id = ?`,
    [contact.id, pickPrimaryPhone(contact.phones), ...emailParams(contact), contact.avatarUri, now, now, counterpartyId]
  );
}

/** A new person from a contact (name taken from the contact the first time only). */
export async function createPersonFromContact(contact: ContactSnapshot) {
  const db = await database();
  const now = new Date().toISOString();
  const taken = await db.getFirstAsync<{ id: number }>("SELECT id FROM counterparties WHERE contact_id = ? AND deleted_at IS NULL", [contact.id]);
  if (taken) {
    // Already here: the photo and emails are brought up to date (an email typed by hand stays when the contact has none).
    await db.runAsync(`UPDATE counterparties SET avatar_uri = COALESCE(?, avatar_uri), ${EMAIL_FROM_CONTACT}, updated_at = ? WHERE id = ?`, [
      contact.avatarUri,
      ...emailParams(contact),
      now,
      taken.id
    ]);
    return taken.id;
  }
  const result = await db.runAsync(
    `INSERT INTO counterparties (uid, name, type, phone, email, other_emails, note, contact_id, avatar_uri, contact_synced_at, created_at, updated_at, deleted_at)
     VALUES (?, ?, 'person', ?, ?, ?, '', ?, ?, ?, ?, ?, NULL)`,
    [makeUid(), contact.name.trim() || "Contact", pickPrimaryPhone(contact.phones), contact.emails[0] ?? "", contact.emails.slice(1).join("\n"), contact.id, contact.avatarUri, now, now, now]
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
     SET phone = ?, ${EMAIL_FROM_CONTACT}, avatar_uri = COALESCE(?, avatar_uri), contact_synced_at = ?, updated_at = ?
     WHERE id = ?`,
    [stillThere ? keepPhone : pickPrimaryPhone(contact.phones), ...emailParams(contact), contact.avatarUri, now, now, counterpartyId]
  );
  return true;
}

/**
 * Emails from a contact: the contact's main email and the others. When the contact has no
 * email at all, what the person already has (e.g. typed by hand) is kept.
 */
const EMAIL_FROM_CONTACT = "email = CASE WHEN ? <> '' THEN ? ELSE email END, other_emails = CASE WHEN ? <> '' THEN ? ELSE other_emails END";

function emailParams(contact: ContactSnapshot) {
  const main = contact.emails[0]?.trim() ?? "";
  const others = contact.emails.slice(1).map((item) => item.trim()).filter(Boolean).join("\n");
  return [main, main, main, others];
}

// ---------------------------------------------------------------------------
// Contact book: people added, edited or removed by hand
// ---------------------------------------------------------------------------

export type PersonDetails = { name: string; phone: string; email: string; note: string };

/** A person added by hand in the contact book. Same-name people are allowed (told apart by their phone). */
export async function createPerson(details: PersonDetails) {
  const name = details.name.trim();
  if (!name) throw new Error(t("Enter a name."));
  const db = await database();
  const now = new Date().toISOString();
  const result = await db.runAsync(
    `INSERT INTO counterparties (uid, name, type, phone, email, other_emails, note, created_at, updated_at, deleted_at)
     VALUES (?, ?, 'person', ?, ?, '', ?, ?, ?, NULL)`,
    [makeUid(), name, details.phone.trim(), details.email.trim(), details.note.trim(), now, now]
  );
  return Number(result.lastInsertRowId);
}

/** Edits a person's name, phone, email and note. Undo puts the old details back. */
export async function updatePerson(counterpartyId: number, details: PersonDetails) {
  const name = details.name.trim();
  if (!name) throw new Error(t("Enter a name."));
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const before = await db.getFirstAsync<Record<string, unknown> & { id: number; name: string }>("SELECT * FROM counterparties WHERE id = ? AND deleted_at IS NULL", [counterpartyId]);
    if (!before) throw new Error(t("Person not found."));
    await recordUndoItemInside(db, {
      action: "update",
      targetType: "counterparty",
      targetId: counterpartyId,
      label: t("Edited {{name}}", { name: before.name }),
      payload: { counterparty: before }
    });
    await db.runAsync("UPDATE counterparties SET name = ?, phone = ?, email = ?, note = ?, updated_at = ? WHERE id = ?", [
      name,
      details.phone.trim(),
      details.email.trim(),
      details.note.trim(),
      now,
      counterpartyId
    ]);
  });
}

/** Debts (not in Trash) a person still has: they block deleting the person. */
export async function countPersonDebts(counterpartyId: number) {
  const db = await database();
  const row = await db.getFirstAsync<{ total: number }>("SELECT COUNT(*) AS total FROM debts WHERE counterparty_id = ? AND deleted_at IS NULL", [counterpartyId]);
  return row?.total ?? 0;
}

/**
 * Removes a person from the contact book (to Trash; Undo brings them back). Only a person with
 * no debts: their debts would lose who they are with, so those are merged or deleted first.
 */
export async function deletePerson(counterpartyId: number) {
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const before = await db.getFirstAsync<Record<string, unknown> & { id: number; name: string }>("SELECT * FROM counterparties WHERE id = ? AND deleted_at IS NULL", [counterpartyId]);
    if (!before) throw new Error(t("Person not found."));
    const debts = await db.getFirstAsync<{ total: number }>("SELECT COUNT(*) AS total FROM debts WHERE counterparty_id = ? AND deleted_at IS NULL", [counterpartyId]);
    if ((debts?.total ?? 0) > 0) throw new Error(t("{{name}} still has debts. Merge them into another person or delete those debts first.", { name: before.name }));
    await recordUndoItemInside(db, {
      action: "delete",
      targetType: "counterparty",
      targetId: counterpartyId,
      label: t("Deleted contact {{name}}", { name: before.name }),
      payload: { counterparty: before }
    });
    await db.runAsync("UPDATE counterparties SET contact_id = NULL, deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, counterpartyId]);
  });
}

/** Email typed by hand on the person sheet. */
export async function setPersonEmail(counterpartyId: number, email: string) {
  const db = await database();
  await db.runAsync("UPDATE counterparties SET email = ?, updated_at = ? WHERE id = ?", [email.trim(), new Date().toISOString(), counterpartyId]);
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

/** Every photo a person refers to, people in Trash included (their photo is kept for Undo). */
export async function listAvatarUrisInUse() {
  const db = await database();
  const rows = await db.getAllAsync<{ avatar_uri: string }>("SELECT DISTINCT avatar_uri FROM counterparties WHERE avatar_uri IS NOT NULL AND avatar_uri <> ''");
  return rows.map((row) => row.avatar_uri);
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
    "UPDATE counterparties SET phone = '', email = '', other_emails = '', avatar_uri = NULL, contact_id = NULL, contact_synced_at = NULL, updated_at = ?",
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
    const into = await db.getFirstAsync<{ id: number; uid: string; name: string; phone: string; email: string; other_emails: string; contact_id: string | null; avatar_uri: string | null; last_reminded_at: string | null }>(
      "SELECT id, uid, name, phone, email, other_emails, contact_id, avatar_uri, last_reminded_at FROM counterparties WHERE id = ? AND deleted_at IS NULL",
      [intoId]
    );
    if (!from || !into) throw new Error(t("Person not found."));
    const debtIds = (await db.getAllAsync<{ id: number }>("SELECT id FROM debts WHERE counterparty_id = ?", [fromId])).map((row) => row.id);
    // Their payment QR codes go along (Undo moves them back).
    const qrIds = await movePaymentQrCodesInside(db, String(from.uid), into.uid, now);
    // Their places in shared subscriptions too (Undo puts them back).
    const subscriptionMembers = await moveSubscriptionMembersInside(db, String(from.uid), into.uid, now);
    await recordUndoItemInside(db, {
      action: "update",
      targetType: "counterparty_merge",
      targetId: fromId,
      label: t("Merged {{from}} into {{into}}", { from: from.name, into: into.name }),
      payload: { mergedPerson: from, intoId, debtIds, intoBefore: into, qrIds, subscriptionMembers }
    });
    await db.runAsync("UPDATE debts SET counterparty_id = ?, updated_at = ? WHERE counterparty_id = ?", [intoId, now, fromId]);
    // Keep details the target lacks.
    await db.runAsync(
      `UPDATE counterparties
       SET phone = CASE WHEN phone = '' THEN ? ELSE phone END,
           email = CASE WHEN email = '' THEN ? ELSE email END,
           other_emails = CASE WHEN other_emails = '' THEN ? ELSE other_emails END,
           contact_id = COALESCE(contact_id, ?),
           avatar_uri = COALESCE(avatar_uri, ?),
           last_reminded_at = CASE WHEN last_reminded_at IS NULL OR (? IS NOT NULL AND ? > last_reminded_at) THEN ? ELSE last_reminded_at END,
           updated_at = ?
       WHERE id = ?`,
      [from.phone, from.email, (from.other_emails as string | undefined) ?? "", from.contact_id, from.avatar_uri, from.last_reminded_at ?? null, from.last_reminded_at ?? null, from.last_reminded_at ?? null, now, intoId]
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

export const DEFAULT_REMINDER_TEMPLATE_EN =
  "Hi {name}, just a gentle reminder about the {total} you still owe me:\n{items}\n{due}Please send it over whenever it suits you. Thanks a lot!";

/**
 * Variables per language. Both sets work in any template; the English names also switch the
 * generated parts (debt lines, due date, money) to English, the Vietnamese names to Vietnamese.
 */
const VARIABLES = {
  vi: { name: "{ten}", total: "{tong}", items: "{cac_khoan}", due: "{han_tra}" },
  en: { name: "{name}", total: "{total}", items: "{items}", due: "{due}" }
} as const;

export function reminderVariables(language: Language = currentLanguage()) {
  const set = VARIABLES[language];
  return [set.name, set.total, set.items, set.due];
}

/** The built-in template for a language. */
export function defaultReminderTemplate(language: Language = currentLanguage()) {
  return language === "vi" ? DEFAULT_REMINDER_TEMPLATE_VI : DEFAULT_REMINDER_TEMPLATE_EN;
}

function isDefaultTemplate(template: string) {
  const trimmed = template.trim();
  return trimmed === "" || trimmed === DEFAULT_REMINDER_TEMPLATE_VI || trimmed === DEFAULT_REMINDER_TEMPLATE_EN;
}

/**
 * The user's own template when they changed it; otherwise the default for the current
 * language (a default is stored as empty, so switching language switches it too).
 */
export async function getReminderTemplate(language: Language = currentLanguage()) {
  const db = await database();
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = ?", [REMINDER_TEMPLATE_SETTING]);
  return row?.value && !isDefaultTemplate(row.value) ? row.value : defaultReminderTemplate(language);
}

export async function setReminderTemplate(template: string) {
  const db = await database();
  await db.runAsync(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [REMINDER_TEMPLATE_SETTING, isDefaultTemplate(template) ? "" : template, new Date().toISOString()]
  );
}

/** Language of the generated parts: English when the template uses an English variable. */
function templateLanguage(template: string): Language {
  const en = VARIABLES.en;
  return [en.name, en.total, en.items, en.due].some((variable) => template.includes(variable)) ? "en" : "vi";
}


/**
 * Fills the template:
 * {ten}/{name} name, {tong}/{total} net still owed, {cac_khoan}/{items} one line per open debt
 * they owe ("- note or category (dd/MM): left"), plus a line taking off what the user owes them;
 * {han_tra}/{due} "Hạn gần nhất: dd/MM." (English: "Nearest due date: dd/MM.") and a new line,
 * or nothing when no due date. The generated parts follow the template's language.
 */
export function renderReminder(template: string, personName: string, debts: DebtSummary[]) {
  const language = templateLanguage(template);
  const money = (value: number) => formatVndIn(value, language);
  const words =
    language === "en"
      ? { debt: "Debt", offset: "Minus what I owe you", due: "Nearest due date" }
      : { debt: "Khoản nợ", offset: "Trừ khoản mình nợ bạn", due: "Hạn gần nhất" };
  const { theyOwe, offset, net: rawNet } = netOwedBy(debts);
  // Never print a negative "you owe me" (callers only offer a reminder when canRemind).
  const net = Math.max(0, rawNet);
  const lines = theyOwe.map((debt) => `- ${debt.note || categoryLabel(debt.category, language) || words.debt} (${debt.date.slice(0, 5)}): ${money(debt.remainingAmount)}`);
  if (offset > 0) lines.push(`- ${words.offset}: -${money(offset)}`);
  const dueDates = theyOwe.map((debt) => debt.dueDate).filter(Boolean).sort((a, b) => dateKey(a).localeCompare(dateKey(b)));
  const due = dueDates.length > 0 ? `${words.due}: ${dueDates[0].slice(0, 5)}.\n` : "";
  let text = template;
  for (const set of [VARIABLES.vi, VARIABLES.en]) {
    text = text.split(set.name).join(personName).split(set.total).join(money(net)).split(set.items).join(lines.join("\n")).split(set.due).join(due);
  }
  return text;
}

function dateKey(date: string) {
  const [day, month, year] = date.split("/");
  return `${year}-${month}-${day}`;
}

function makeUid() {
  return `party-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
