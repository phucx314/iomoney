import { PaymentQrCode } from "../domain/types";
import { database } from "./database";

/**
 * Payment QR codes of a person (VietQR, bank or MoMo screenshots...): 0..n per person, each with
 * an optional label. The images live in the app's own folder (application/paymentQr.ts); rows
 * point to them by uri. Rows are keyed by the person's uid, not id, so a restore from CSV (which
 * recreates people with the same uids) keeps them attached. Images are not in the CSV backup.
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
  sort_order: number;
  created_at: string;
  updated_at: string;
};

function fromDb(row: DbQr): PaymentQrCode {
  return {
    id: row.id,
    uid: row.uid,
    counterpartyUid: row.counterparty_uid,
    label: row.label,
    imageUri: row.image_uri,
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

/** Adds a QR code (image already copied into the app) at the end of the person's list. */
export async function addPaymentQrCode(counterpartyUid: string, imageUri: string, label = "") {
  const db = await database();
  const now = new Date().toISOString();
  const last = await db.getFirstAsync<{ next: number | null }>(
    "SELECT MAX(sort_order) + 1 AS next FROM payment_qr_codes WHERE counterparty_uid = ? AND deleted_at IS NULL",
    [counterpartyUid]
  );
  const result = await db.runAsync(
    `INSERT INTO payment_qr_codes (uid, counterparty_uid, label, image_uri, sort_order, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL)`,
    [`qr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`, counterpartyUid, label.trim(), imageUri, last?.next ?? 0, now, now]
  );
  return Number(result.lastInsertRowId);
}

export async function setPaymentQrLabel(id: number, label: string) {
  const db = await database();
  await db.runAsync("UPDATE payment_qr_codes SET label = ?, updated_at = ? WHERE id = ?", [label.trim(), new Date().toISOString(), id]);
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

/** To Trash (soft delete). The image file is removed by the next prune. */
export async function deletePaymentQrCode(id: number) {
  const db = await database();
  const now = new Date().toISOString();
  await db.runAsync("UPDATE payment_qr_codes SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, id]);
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

/** Image files live QR codes use (for pruning the folder). */
export async function listPaymentQrImagesInUse() {
  const db = await database();
  const rows = await db.getAllAsync<{ image_uri: string }>("SELECT DISTINCT image_uri FROM payment_qr_codes WHERE deleted_at IS NULL");
  return rows.map((row) => row.image_uri);
}
