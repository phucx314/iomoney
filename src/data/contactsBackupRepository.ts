import { findBank } from "../domain/banks";
import { normalizePhone } from "../domain/people";
import { readPaymentQrUsage } from "../domain/paymentQrUsage";
import { Counterparty, CounterpartyType, PaymentQrCode, PaymentQrUsage } from "../domain/types";
import { parsePaymentQr } from "../domain/vietqr";
import { t } from "../i18n";
import { database } from "./database";
import { listCounterparties } from "./debtRepository";
import { recordUndoItemInside } from "./maintenanceRepository";
import type { PaymentQrDraft } from "./paymentQrRepository";
import { hasSameCodeInside, makePaymentQrUid, qrFieldsFromFile } from "./paymentQrRepository";

/**
 * Contacts backup: every person in the contact book with their photo and payment QR codes, in one
 * JSON file (no debts or transactions: those are in the CSV). Importing adds what is missing and
 * never overwrites: people are matched by uid, then phone, then exact name.
 * Files and photos are handled in application/contactsBackup.ts.
 */

export const CONTACTS_BACKUP_FORMAT = "iomoney-contacts";
/** 2 + accounts typed by hand (`source`), which may have no QR; 3 + an account's `usage` (older files: normal). */
export const CONTACTS_BACKUP_VERSION = 3;

export type BackupImage = { mime: string; base64: string };

export type ContactsBackupQr = {
  uid: string;
  label: string;
  payload: string;
  source: PaymentQrCode["source"];
  usage: PaymentQrUsage;
  bankId: string | null;
  accountNumber: string;
  accountName: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  /** Only for an old screenshot that could not be read (no payload). */
  image: BackupImage | null;
};

export type ContactsBackupPerson = {
  uid: string;
  name: string;
  type: CounterpartyType;
  phone: string;
  email: string;
  otherEmails: string[];
  note: string;
  createdAt: string;
  updatedAt: string;
  avatar: BackupImage | null;
  paymentQr: ContactsBackupQr[];
};

export type ContactsBackup = {
  format: typeof CONTACTS_BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  people: ContactsBackupPerson[];
};

// ---------------------------------------------------------------------------
// Writing and reading the file
// ---------------------------------------------------------------------------

/** The backup's text. Images come from the caller (it reads the files). */
export function toContactsBackup(
  people: Counterparty[],
  codes: PaymentQrCode[],
  images: { avatars: Map<number, BackupImage>; qr: Map<number, BackupImage> },
  now = new Date()
): ContactsBackup {
  return {
    format: CONTACTS_BACKUP_FORMAT,
    version: CONTACTS_BACKUP_VERSION,
    exportedAt: now.toISOString(),
    people: people.map((person) => ({
      uid: person.uid,
      name: person.name,
      type: person.type,
      phone: person.phone,
      email: person.email ?? "",
      otherEmails: person.otherEmails ?? [],
      note: person.note,
      createdAt: person.createdAt,
      updatedAt: person.updatedAt,
      avatar: images.avatars.get(person.id) ?? null,
      paymentQr: codes
        .filter((code) => code.counterpartyUid === person.uid && (code.payload || code.source === "typed" || images.qr.has(code.id)))
        .map((code) => ({
          uid: code.uid,
          label: code.label,
          payload: code.payload,
          source: code.source,
          usage: code.usage,
          bankId: code.bankId,
          accountNumber: code.accountNumber,
          accountName: code.accountName,
          sortOrder: code.sortOrder,
          createdAt: code.createdAt,
          updatedAt: code.updatedAt,
          image: code.payload ? null : images.qr.get(code.id) ?? null
        }))
    }))
  };
}

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const record = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const list = (value: unknown) => (Array.isArray(value) ? value : []);

function readImage(value: unknown): BackupImage | null {
  const item = record(value);
  const mime = text(item.mime);
  const base64 = text(item.base64);
  return IMAGE_TYPES.includes(mime) && base64 && /^[A-Za-z0-9+/]+={0,2}$/.test(base64) ? { mime, base64 } : null;
}

function readQr(value: unknown): ContactsBackupQr | null {
  const item = record(value);
  const source = item.source === "typed" ? "typed" : "scan";
  const payload = text(item.payload);
  if (source === "scan" && payload && parsePaymentQr(payload).kind === "damaged") return null;
  const image = payload || source === "typed" ? null : readImage(item.image);
  const details: PaymentQrDraft = {
    payload,
    source,
    bankId: findBank(text(item.bankId))?.id ?? null,
    accountNumber: text(item.accountNumber),
    accountName: text(item.accountName),
    label: text(item.label)
  };
  // An old picture has no payload to check against.
  const fields = image ? details : qrFieldsFromFile(details);
  if (!fields) return null;
  const now = new Date().toISOString();
  return {
    uid: text(item.uid) || makePaymentQrUid(),
    ...fields,
    usage: readPaymentQrUsage(item.usage),
    sortOrder: Number(item.sortOrder) || 0,
    createdAt: text(item.createdAt) || now,
    updatedAt: text(item.updatedAt) || now,
    image
  };
}

/** Reads a contacts backup, or throws a message for the user. Entries without a name are left out. */
export function parseContactsBackup(content: string): ContactsBackup {
  let data: Record<string, unknown>;
  try {
    data = record(JSON.parse(content.trim()));
  } catch {
    throw new Error(t("This is not an IOMoney contacts backup."));
  }
  if (data.format !== CONTACTS_BACKUP_FORMAT || !Array.isArray(data.people)) throw new Error(t("This is not an IOMoney contacts backup."));
  if (Number(data.version) > CONTACTS_BACKUP_VERSION) throw new Error(t("This file was made by a newer version of IOMoney. Update the app first."));
  const now = new Date().toISOString();
  const seen = new Set<string>();
  const people: ContactsBackupPerson[] = [];
  for (const value of data.people) {
    const item = record(value);
    const uid = text(item.uid);
    const name = text(item.name);
    if (!name || !uid || seen.has(uid)) continue;
    seen.add(uid);
    people.push({
      uid,
      name,
      type: item.type === "organization" ? "organization" : "person",
      phone: text(item.phone),
      email: text(item.email),
      otherEmails: list(item.otherEmails).map(text).filter(Boolean),
      note: text(item.note),
      createdAt: text(item.createdAt) || now,
      updatedAt: text(item.updatedAt) || now,
      avatar: readImage(item.avatar),
      paymentQr: list(item.paymentQr).map(readQr).filter((code): code is ContactsBackupQr => code !== null)
    });
  }
  return { format: CONTACTS_BACKUP_FORMAT, version: CONTACTS_BACKUP_VERSION, exportedAt: text(data.exportedAt), people };
}

// ---------------------------------------------------------------------------
// Matching
// ---------------------------------------------------------------------------

export type ContactsImportEntry = {
  person: ContactsBackupPerson;
  /** Who it is here: the same record, the same phone, only the same name (asked), or nobody. */
  match: "uid" | "phone" | "name" | "new";
  existing: Counterparty | null;
};

const nameKey = (name: string) => name.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
const phoneKey = (phone: string) => {
  const digits = normalizePhone(phone);
  return digits.length >= 8 ? digits : "";
};

/**
 * Who each person in the file is here. Nobody here is matched twice, and two different phone
 * numbers never match by name (two people can be called Minh).
 */
export function planContactsImport(backup: ContactsBackup, people: Counterparty[]): ContactsImportEntry[] {
  const free = new Map(people.filter((person) => !person.deletedAt).map((person) => [person.id, person]));
  const entries: ContactsImportEntry[] = backup.people.map((person) => ({ person, match: "new", existing: null }));
  const take = (entry: ContactsImportEntry, match: ContactsImportEntry["match"], candidates: Counterparty[]) => {
    if (entry.existing || candidates.length !== 1) return;
    entry.match = match;
    entry.existing = candidates[0];
    free.delete(candidates[0].id);
  };
  for (const entry of entries) take(entry, "uid", [...free.values()].filter((item) => item.uid === entry.person.uid));
  for (const entry of entries) {
    const phone = phoneKey(entry.person.phone);
    if (!phone) continue;
    const same = [...free.values()].filter((item) => phoneKey(item.phone) === phone);
    take(entry, "phone", same.length > 1 ? same.filter((item) => nameKey(item.name) === nameKey(entry.person.name)) : same);
  }
  for (const entry of entries) {
    const phone = phoneKey(entry.person.phone);
    const same = [...free.values()].filter((item) => nameKey(item.name) === nameKey(entry.person.name));
    if (same.length !== 1) continue;
    const other = phoneKey(same[0].phone);
    if (!phone || !other || phone === other) take(entry, "name", same);
  }
  return entries;
}

export async function previewContactsImport(content: string) {
  return planContactsImport(parseContactsBackup(content), await listCounterparties());
}

// ---------------------------------------------------------------------------
// Importing
// ---------------------------------------------------------------------------

/** Where the caller saved the images of one entry. */
export type ContactsImportFiles = { avatarUri: string | null; qrImages: Map<string, string> };

export type ContactsImportResult = { created: number; updated: number; codes: number; undoId: number | null };

type PersonRow = Record<string, unknown> & { id: number; uid: string; phone: string; email: string; other_emails: string | null; note: string; avatar_uri: string | null; deleted_at: string | null };

/**
 * Imports the planned entries in one transaction: new people are created (or come back from
 * Trash), existing ones only get what they lack, and missing payment QR codes are added. One Undo
 * entry takes it all back.
 */
export async function applyContactsImport(entries: Array<ContactsImportEntry & { files: ContactsImportFiles }>): Promise<ContactsImportResult> {
  const db = await database();
  const now = new Date().toISOString();
  const createdIds: number[] = [];
  const before: PersonRow[] = [];
  const createdQrIds: number[] = [];
  const revivedQrIds: number[] = [];
  let undoId: number | null = null;

  await db.withTransactionAsync(async () => {
    for (const { person, existing, files } of entries) {
      const row = existing
        ? await db.getFirstAsync<PersonRow>("SELECT * FROM counterparties WHERE id = ? AND deleted_at IS NULL", [existing.id])
        : await db.getFirstAsync<PersonRow>("SELECT * FROM counterparties WHERE uid = ?", [person.uid]);
      let uid = person.uid;
      let changed = true;
      if (row) {
        uid = row.uid;
        const emails = mergeEmails(row, person);
        const next = {
          phone: row.phone || person.phone,
          email: emails[0] ?? "",
          other: emails.slice(1).join("\n"),
          note: row.note || person.note,
          avatar: row.avatar_uri || files.avatarUri
        };
        changed =
          Boolean(row.deleted_at) ||
          next.phone !== row.phone ||
          next.email !== row.email ||
          next.other !== (row.other_emails ?? "") ||
          next.note !== row.note ||
          (next.avatar ?? "") !== (row.avatar_uri ?? "");
        if (changed) {
          before.push(row);
          await db.runAsync("UPDATE counterparties SET phone = ?, email = ?, other_emails = ?, note = ?, avatar_uri = ?, deleted_at = NULL, updated_at = ? WHERE id = ?", [
            next.phone,
            next.email,
            next.other,
            next.note,
            next.avatar ?? null,
            now,
            row.id
          ]);
        }
      } else {
        const result = await db.runAsync(
          `INSERT INTO counterparties (uid, name, type, phone, email, other_emails, note, avatar_uri, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
          [person.uid, person.name, person.type, person.phone, person.email, person.otherEmails.join("\n"), person.note, files.avatarUri, person.createdAt, now]
        );
        createdIds.push(Number(result.lastInsertRowId));
      }
      await importCodesInside(db, uid, person.paymentQr, files.qrImages, now, createdQrIds, revivedQrIds);
    }
    if (createdIds.length + before.length + createdQrIds.length + revivedQrIds.length === 0) return;
    await recordUndoItemInside(db, {
      action: "create",
      targetType: "counterparty",
      targetId: null,
      label: t("Imported contacts"),
      payload: { contactsImport: { createdIds, before, createdQrIds, revivedQrIds } }
    });
    undoId = (await db.getFirstAsync<{ id: number }>("SELECT MAX(id) AS id FROM undo_items"))?.id ?? null;
  });
  const revived = before.filter((row) => row.deleted_at).length;
  return { created: createdIds.length + revived, updated: before.length - revived, codes: createdQrIds.length + revivedQrIds.length, undoId };
}

/** The person's own emails first, then new ones from the file. */
function mergeEmails(row: PersonRow, person: ContactsBackupPerson) {
  const seen = new Set<string>();
  return [row.email, ...(row.other_emails ?? "").split("\n"), person.email, ...person.otherEmails]
    .map((email) => email.trim())
    .filter((email) => {
      const key = email.toLowerCase();
      if (!email || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

async function importCodesInside(
  db: Awaited<ReturnType<typeof database>>,
  personUid: string,
  codes: ContactsBackupQr[],
  images: Map<string, string>,
  now: string,
  createdIds: number[],
  revivedIds: number[]
) {
  const last = await db.getFirstAsync<{ next: number | null }>("SELECT MAX(sort_order) + 1 AS next FROM payment_qr_codes WHERE counterparty_uid = ? AND deleted_at IS NULL", [personUid]);
  let order = last?.next ?? 0;
  for (const code of [...codes].sort((a, b) => a.sortOrder - b.sortOrder)) {
    const imageUri = code.image ? images.get(code.uid) ?? "" : "";
    if (!code.payload && code.source !== "typed" && !imageUri) continue;
    if (await hasSameCodeInside(db, personUid, code)) continue;
    const known = await db.getFirstAsync<{ id: number; deleted_at: string | null }>("SELECT id, deleted_at FROM payment_qr_codes WHERE uid = ?", [code.uid]);
    if (known && !known.deleted_at) continue;
    if (known) {
      await db.runAsync("UPDATE payment_qr_codes SET counterparty_uid = ?, sort_order = ?, deleted_at = NULL, updated_at = ? WHERE id = ?", [personUid, order, now, known.id]);
      revivedIds.push(known.id);
    } else {
      const result = await db.runAsync(
        `INSERT INTO payment_qr_codes
           (uid, counterparty_uid, label, image_uri, payload, source, bank_id, account_number, account_name, usage, sort_order, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [code.uid, personUid, code.label, imageUri, code.payload, code.source, code.bankId, code.accountNumber, code.accountName, code.usage, order, code.createdAt, now]
      );
      createdIds.push(Number(result.lastInsertRowId));
    }
    order += 1;
  }
}

/** Which of a person's images are worth saving: a photo they lack, codes that will be added. */
export async function neededImages(entry: ContactsImportEntry) {
  const db = await database();
  const row = entry.existing ?? (await db.getFirstAsync<{ uid: string; avatar_uri: string | null }>("SELECT uid, avatar_uri FROM counterparties WHERE uid = ?", [entry.person.uid]));
  const hasAvatar = row ? Boolean("avatar_uri" in row ? row.avatar_uri : (row as Counterparty).avatarUri) : false;
  const codes: ContactsBackupQr[] = [];
  for (const code of entry.person.paymentQr) {
    if (!code.image) continue;
    const known = await db.getFirstAsync<{ id: number }>("SELECT id FROM payment_qr_codes WHERE uid = ?", [code.uid]);
    if (!known) codes.push(code);
  }
  return { avatar: hasAvatar ? null : entry.person.avatar, codes };
}
