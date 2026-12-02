import { PaymentQrCode } from "../domain/types";
import { parsePaymentQr } from "../domain/vietqr";
import { database } from "./database";

/**
 * Payment QR codes of a person (VietQR, bank, wallets): 0..n per person, each with an optional
 * label. Only the text inside the QR is stored; the code is drawn again from it. Rows are keyed by
 * the person's uid, not id, so a restore from CSV (which recreates people with the same uids)
 * keeps them attached. Versions before 2.9 stored a screenshot instead: those rows have an
 * `image_uri` and no payload until they are read (convertPaymentQrImage), and are not in the CSV.
 */

type Db = Awaited<ReturnType<typeof database>>;

export const PAYMENT_QR_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS payment_qr_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uid TEXT NOT NULL UNIQUE,
    counterparty_uid TEXT NOT NULL,
    label TEXT NOT NULL DEFAULT '',
    image_uri TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_payment_qr_person ON payment_qr_codes(counterparty_uid, deleted_at);`;

type DbQr = {
  id: number;
  uid: string;
  counterparty_uid: string;
  label: string;
  image_uri: string;
  payload: string;
  bank_id: string | null;
  account_number: string;
  account_name: string;
  decode_state: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

/** What is saved for a code: the QR's text and who it pays. */
export type PaymentQrDraft = Pick<PaymentQrCode, "payload" | "bankId" | "accountNumber" | "accountName" | "label">;

/** A code as it is written to backups. */
export type PaymentQrRecord = PaymentQrDraft & Pick<PaymentQrCode, "uid" | "counterpartyUid" | "sortOrder" | "createdAt" | "updatedAt">;

/** The same QR is already saved for this person. */
export class PaymentQrExistsError extends Error {}

function fromDb(row: DbQr): PaymentQrCode {
  return {
    id: row.id,
    uid: row.uid,
    counterpartyUid: row.counterparty_uid,
    label: row.label,
    payload: row.payload,
    bankId: row.bank_id,
    accountNumber: row.account_number,
    accountName: row.account_name,
    imageUri: row.image_uri,
    unreadable: !row.payload && row.decode_state === "failed",
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

/** Every live QR code, in each person's order. */
export async function listPaymentQrCodes(): Promise<PaymentQrCode[]> {
  const db = await database();
  const rows = await db.getAllAsync<DbQr>("SELECT * FROM payment_qr_codes WHERE deleted_at IS NULL ORDER BY counterparty_uid, sort_order, id");
  return rows.map(fromDb);
}

export function makePaymentQrUid() {
  return `qr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Adds a QR code at the end of the person's list. The same QR twice is refused. */
export async function addPaymentQrCode(counterpartyUid: string, draft: PaymentQrDraft) {
  const payload = draft.payload.trim();
  if (!payload) throw new Error("empty payload");
  const db = await database();
  const now = new Date().toISOString();
  const same = await db.getFirstAsync<{ id: number }>(
    "SELECT id FROM payment_qr_codes WHERE counterparty_uid = ? AND payload = ? AND deleted_at IS NULL",
    [counterpartyUid, payload]
  );
  if (same) throw new PaymentQrExistsError("already saved");
  const last = await db.getFirstAsync<{ next: number | null }>(
    "SELECT MAX(sort_order) + 1 AS next FROM payment_qr_codes WHERE counterparty_uid = ? AND deleted_at IS NULL",
    [counterpartyUid]
  );
  const result = await db.runAsync(
    `INSERT INTO payment_qr_codes
       (uid, counterparty_uid, label, image_uri, payload, bank_id, account_number, account_name, sort_order, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, NULL)`,
    [makePaymentQrUid(), counterpartyUid, draft.label.trim(), payload, draft.bankId, draft.accountNumber.trim(), draft.accountName.trim(), last?.next ?? 0, now, now]
  );
  return Number(result.lastInsertRowId);
}

/** Edits what is shown for a code. The QR itself (payload) never changes. */
export async function updatePaymentQrCode(id: number, details: Omit<PaymentQrDraft, "payload">) {
  const db = await database();
  await db.runAsync("UPDATE payment_qr_codes SET label = ?, bank_id = ?, account_number = ?, account_name = ?, updated_at = ? WHERE id = ?", [
    details.label.trim(),
    details.bankId,
    details.accountNumber.trim(),
    details.accountName.trim(),
    new Date().toISOString(),
    id
  ]);
}

// ---------------------------------------------------------------------------
// Screenshots saved by versions before 2.9
// ---------------------------------------------------------------------------

/** Old images not looked at yet. Codes in Trash too, so Undo brings back a readable one. */
export async function listUnreadPaymentQrImages() {
  const db = await database();
  return db.getAllAsync<{ id: number; image_uri: string }>(
    "SELECT id, image_uri FROM payment_qr_codes WHERE payload = '' AND image_uri <> '' AND decode_state = '' ORDER BY id"
  );
}

/** The image's QR was read: the payload takes its place (the label the user gave stays). */
export async function convertPaymentQrImage(id: number, read: Omit<PaymentQrDraft, "label">) {
  const db = await database();
  await db.runAsync(
    "UPDATE payment_qr_codes SET payload = ?, bank_id = ?, account_number = ?, account_name = ?, image_uri = '', decode_state = '', updated_at = ? WHERE id = ? AND payload = ''",
    [read.payload, read.bankId, read.accountNumber, read.accountName, new Date().toISOString(), id]
  );
}

/** The image was found under another path (same file name). */
export async function relinkPaymentQrImage(id: number, imageUri: string) {
  const db = await database();
  await db.runAsync("UPDATE payment_qr_codes SET image_uri = ? WHERE id = ? AND payload = ''", [imageUri, id]);
}

/** No single payment QR in the image: it is kept and shown as before. */
export async function markPaymentQrImageUnreadable(id: number) {
  const db = await database();
  await db.runAsync("UPDATE payment_qr_codes SET decode_state = 'failed' WHERE id = ? AND payload = ''", [id]);
}

// ---------------------------------------------------------------------------
// Backup
// ---------------------------------------------------------------------------

/** Codes for the CSV backup. Old images that could not be read have no payload and are left out. */
export async function allPaymentQrForExport(): Promise<PaymentQrRecord[]> {
  return (await listPaymentQrCodes()).filter((code) => code.payload);
}

/**
 * The bank and account of a VietQR always come from the code itself, whatever a file says: a
 * copied account number must be the one the QR pays.
 */
export function exactQrFields(item: Omit<PaymentQrDraft, "label">) {
  const parsed = parsePaymentQr(item.payload);
  if (parsed.kind !== "vietqr") return { bankId: item.bankId, accountNumber: item.accountNumber, accountName: item.accountName };
  return { bankId: parsed.bankId ?? item.bankId, accountNumber: parsed.accountNumber, accountName: item.accountName || parsed.accountName };
}

/** Codes from an imported CSV (people are matched by uid). */
export async function importPaymentQr(records: PaymentQrRecord[]) {
  const db = await database();
  await db.withTransactionAsync(async () => {
    await importPaymentQrInside(db, records);
  });
}

/**
 * Writes codes from a backup, by uid. A code here with a newer change (an edit or a delete) stays
 * as it is, unless `replace` (restoring a whole backup).
 */
export async function importPaymentQrInside(db: Db, records: PaymentQrRecord[], replace = false) {
  for (const item of records) {
    if (!item.uid || !item.counterpartyUid || !item.payload) continue;
    const exact = exactQrFields(item);
    await db.runAsync(
      `INSERT INTO payment_qr_codes
         (uid, counterparty_uid, label, image_uri, payload, bank_id, account_number, account_name, sort_order, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, NULL)
       ON CONFLICT(uid) DO UPDATE SET
         counterparty_uid = excluded.counterparty_uid,
         label = excluded.label,
         image_uri = '',
         payload = excluded.payload,
         bank_id = excluded.bank_id,
         account_number = excluded.account_number,
         account_name = excluded.account_name,
         sort_order = excluded.sort_order,
         updated_at = excluded.updated_at,
         deleted_at = NULL
       ${replace ? "" : "WHERE excluded.updated_at > payment_qr_codes.updated_at"}`,
      [item.uid, item.counterpartyUid, item.label, item.payload, exact.bankId, exact.accountNumber, exact.accountName, item.sortOrder, item.createdAt, item.updatedAt]
    );
  }
}

/** Moves a QR code one place up (-1) or down (+1) in its person's list. */
export async function movePaymentQrCode(id: number, step: -1 | 1) {
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<{ counterparty_uid: string }>("SELECT counterparty_uid FROM payment_qr_codes WHERE id = ?", [id]);
    if (!row) return;
    const list = await db.getAllAsync<{ id: number }>(
      "SELECT id FROM payment_qr_codes WHERE counterparty_uid = ? AND deleted_at IS NULL ORDER BY sort_order, id",
      [row.counterparty_uid]
    );
    const index = list.findIndex((item) => item.id === id);
    const target = index + step;
    if (index < 0 || target < 0 || target >= list.length) return;
    const order = list.map((item) => item.id);
    [order[index], order[target]] = [order[target], order[index]];
    for (const [position, itemId] of order.entries()) {
      await db.runAsync("UPDATE payment_qr_codes SET sort_order = ?, updated_at = ? WHERE id = ?", [position, now, itemId]);
    }
  });
}

/** To Trash (soft delete); restorePaymentQrCode brings it back. */
export async function deletePaymentQrCode(id: number) {
  const db = await database();
  const now = new Date().toISOString();
  await db.runAsync("UPDATE payment_qr_codes SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, id]);
}

export async function restorePaymentQrCode(id: number) {
  const db = await database();
  await db.runAsync("UPDATE payment_qr_codes SET deleted_at = NULL, updated_at = ? WHERE id = ?", [new Date().toISOString(), id]);
}

/** Moves every QR code of one person to another (merging people). Returns the moved ids. */
export async function movePaymentQrCodesInside(db: Db, fromUid: string, intoUid: string, now: string) {
  const moved = await db.getAllAsync<{ id: number }>("SELECT id FROM payment_qr_codes WHERE counterparty_uid = ? AND deleted_at IS NULL", [fromUid]);
  const base = await db.getFirstAsync<{ next: number | null }>(
    "SELECT MAX(sort_order) + 1 AS next FROM payment_qr_codes WHERE counterparty_uid = ? AND deleted_at IS NULL",
    [intoUid]
  );
  for (const [offset, row] of moved.entries()) {
    await db.runAsync("UPDATE payment_qr_codes SET counterparty_uid = ?, sort_order = ?, updated_at = ? WHERE id = ?", [intoUid, (base?.next ?? 0) + offset, now, row.id]);
  }
  return moved.map((row) => row.id);
}

/** Old image files still needed (for pruning the folder); codes in Trash keep theirs for Undo. */
export async function listPaymentQrImagesInUse() {
  const db = await database();
  const rows = await db.getAllAsync<{ image_uri: string }>("SELECT DISTINCT image_uri FROM payment_qr_codes WHERE image_uri <> ''");
  return rows.map((row) => row.image_uri);
}
