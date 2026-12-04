import { orderAfterMove, orderAfterUsage, readPaymentQrUsage } from "../domain/paymentQrUsage";
import { PaymentQrCode, PaymentQrUsage } from "../domain/types";
import { cleanAccountNumber, isAccountNumber, parsePaymentQr, paymentAccountKey, typedQrPayload } from "../domain/vietqr";
import { database } from "./database";

/**
 * Payment QR codes of a person (VietQR, bank, wallets): 0..n per person, each with an optional
 * label. Only the text inside the QR is stored; the code is drawn again from it. An account can
 * also be typed (`source` "typed"): its payload is made from the bank and number, or stays empty
 * when the account can only be copied (domain/vietqr.ts). Rows are keyed by
 * the person's uid, not id, so a restore from CSV (which recreates people with the same uids)
 * keeps them attached. Versions before 2.9 stored a screenshot instead: those rows have an
 * `image_uri` and no payload until they are read (convertPaymentQrImage), and are not in the CSV.
 * `usage` puts favourites first and accounts no longer used last; `sort_order` is the user's order
 * inside those groups (domain/paymentQrUsage.ts).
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
  source: string;
  usage: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

/** What is saved for a code: the QR's text and who it pays. */
export type PaymentQrDraft = Pick<PaymentQrCode, "payload" | "bankId" | "accountNumber" | "accountName" | "label" | "source">;

/** A code as it is written to backups. */
export type PaymentQrRecord = PaymentQrDraft & Pick<PaymentQrCode, "uid" | "counterpartyUid" | "usage" | "sortOrder" | "createdAt" | "updatedAt">;

/** Favourites, then normal accounts, then the ones no longer used. */
const USAGE_RANK_SQL = "CASE usage WHEN 'favourite' THEN 0 WHEN 'unused' THEN 2 ELSE 1 END";

/** The same QR or account is already saved for this person. */
export class PaymentQrExistsError extends Error {}

/** A scanned code is for an account that was typed before: it can take its place. */
export class PaymentQrTypedExistsError extends Error {}

function fromDb(row: DbQr): PaymentQrCode {
  return {
    id: row.id,
    uid: row.uid,
    counterpartyUid: row.counterparty_uid,
    label: row.label,
    payload: row.payload,
    source: row.source === "typed" ? "typed" : "scan",
    bankId: row.bank_id,
    accountNumber: row.account_number,
    accountName: row.account_name,
    imageUri: row.image_uri,
    unreadable: !row.payload && Boolean(row.image_uri) && row.decode_state === "failed",
    usage: readPaymentQrUsage(row.usage),
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

/** Every live QR code, in each person's order: favourites first, unused last. */
export async function listPaymentQrCodes(): Promise<PaymentQrCode[]> {
  const db = await database();
  const rows = await db.getAllAsync<DbQr>(`SELECT * FROM payment_qr_codes WHERE deleted_at IS NULL ORDER BY counterparty_uid, ${USAGE_RANK_SQL}, sort_order, id`);
  return rows.map(fromDb);
}

/** One person's live codes in their order. */
async function personCodesInside(db: Db, counterpartyUid: string) {
  const rows = await db.getAllAsync<DbQr>(`SELECT * FROM payment_qr_codes WHERE counterparty_uid = ? AND deleted_at IS NULL ORDER BY ${USAGE_RANK_SQL}, sort_order, id`, [counterpartyUid]);
  return rows.map(fromDb);
}

/** Writes a person's list order back as sort_order 0, 1, 2... (only the rows that change). */
async function saveOrderInside(db: Db, order: PaymentQrCode[], now: string) {
  for (const [position, code] of order.entries()) {
    if (code.sortOrder !== position) await db.runAsync("UPDATE payment_qr_codes SET sort_order = ?, updated_at = ? WHERE id = ?", [position, now, code.id]);
  }
}

export function makePaymentQrUid() {
  return `qr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * What is stored for a code, or null when it holds nothing usable. A typed account is cleaned and
 * its QR made here, so the two always agree; a scanned VietQR keeps the bank and account it pays.
 */
export function storedQrFields(draft: PaymentQrDraft): PaymentQrDraft | null {
  const accountName = draft.accountName.trim();
  const label = draft.label.trim();
  if (draft.source === "typed") {
    const accountNumber = cleanAccountNumber(draft.accountNumber);
    if (!isAccountNumber(accountNumber)) return null;
    return { source: "typed", payload: typedQrPayload(draft.bankId, accountNumber), bankId: draft.bankId, accountNumber, accountName, label };
  }
  const payload = draft.payload.trim();
  if (!payload) return null;
  return { source: "scan", payload, ...exactAccount(payload, draft), accountName, label };
}

/** The bank and account a scanned VietQR pays; other codes keep what the user chose. */
function exactAccount(payload: string, item: Pick<PaymentQrDraft, "bankId" | "accountNumber">) {
  const parsed = parsePaymentQr(payload);
  if (parsed.kind !== "vietqr") return { bankId: item.bankId, accountNumber: item.accountNumber.trim() };
  return { bankId: parsed.bankId ?? item.bankId, accountNumber: parsed.accountNumber };
}

/** The person's live codes with the same QR text or the same account. */
async function sameCodesInside(db: Db, counterpartyUid: string, fields: PaymentQrDraft, exceptId = 0) {
  const key = paymentAccountKey(fields);
  const rows = await db.getAllAsync<DbQr>("SELECT * FROM payment_qr_codes WHERE counterparty_uid = ? AND deleted_at IS NULL AND id <> ? ORDER BY sort_order, id", [
    counterpartyUid,
    exceptId
  ]);
  return rows.map(fromDb).filter((row) => (fields.payload !== "" && row.payload === fields.payload) || (key !== "" && paymentAccountKey(row) === key));
}

/** True when the person already has this QR or account, in a row that is not one of `exceptUids`. */
export async function hasSameCodeInside(db: Db, counterpartyUid: string, fields: PaymentQrDraft, exceptUids?: Set<string>) {
  return (await sameCodesInside(db, counterpartyUid, fields)).some((row) => !exceptUids?.has(row.uid));
}

async function insertInside(db: Db, counterpartyUid: string, fields: PaymentQrDraft, order: number | null, now: string, usage: PaymentQrUsage = "normal") {
  const last = await db.getFirstAsync<{ next: number | null }>(
    "SELECT MAX(sort_order) + 1 AS next FROM payment_qr_codes WHERE counterparty_uid = ? AND deleted_at IS NULL",
    [counterpartyUid]
  );
  const result = await db.runAsync(
    `INSERT INTO payment_qr_codes
       (uid, counterparty_uid, label, image_uri, payload, source, bank_id, account_number, account_name, usage, sort_order, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    [makePaymentQrUid(), counterpartyUid, fields.label, fields.payload, fields.source, fields.bankId, fields.accountNumber, fields.accountName, usage, order ?? last?.next ?? 0, now, now]
  );
  return Number(result.lastInsertRowId);
}

/**
 * Adds a code or a typed account at the end of the person's list. The same QR or account twice is
 * refused; PaymentQrTypedExistsError when a scan matches only typed accounts.
 */
export async function addPaymentQrCode(counterpartyUid: string, draft: PaymentQrDraft) {
  const fields = storedQrFields(draft);
  if (!fields) throw new Error("nothing to save");
  const db = await database();
  const now = new Date().toISOString();
  let id = 0;
  await db.withTransactionAsync(async () => {
    const same = await sameCodesInside(db, counterpartyUid, fields);
    if (same.length > 0) {
      const onlyTyped = fields.source === "scan" && same.every((row) => row.source === "typed");
      throw onlyTyped ? new PaymentQrTypedExistsError("typed before") : new PaymentQrExistsError("already saved");
    }
    id = await insertInside(db, counterpartyUid, fields, null, now);
  });
  return id;
}

/**
 * A scanned code takes the place of the same account typed before (which goes to Trash). The label
 * and holder name given to the typed one stay when the new code has none, its place and usage always.
 */
export async function replaceTypedPaymentQr(counterpartyUid: string, draft: PaymentQrDraft) {
  const fields = storedQrFields(draft);
  if (!fields || fields.source !== "scan") throw new Error("not a scanned code");
  const db = await database();
  const now = new Date().toISOString();
  let id = 0;
  let replacedIds: number[] = [];
  await db.withTransactionAsync(async () => {
    const same = await sameCodesInside(db, counterpartyUid, fields);
    if (same.some((row) => row.source !== "typed")) throw new PaymentQrExistsError("already saved");
    replacedIds = same.map((row) => row.id);
    for (const row of same) await db.runAsync("UPDATE payment_qr_codes SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, row.id]);
    const kept = { ...fields, label: fields.label || same[0]?.label || "", accountName: fields.accountName || same[0]?.accountName || "" };
    id = await insertInside(db, counterpartyUid, kept, same[0]?.sortOrder ?? null, now, same[0]?.usage);
  });
  return { id, replacedIds };
}

/** Undo of replaceTypedPaymentQr: the typed accounts come back, the scanned code goes to Trash. */
export async function undoReplaceTypedPaymentQr(replaced: { id: number; replacedIds: number[] }) {
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync("UPDATE payment_qr_codes SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, replaced.id]);
    for (const id of replaced.replacedIds) await db.runAsync("UPDATE payment_qr_codes SET deleted_at = NULL, updated_at = ? WHERE id = ?", [now, id]);
  });
}

/**
 * Edits a code. A scanned QR never changes, nor the bank and account it pays; the QR of a typed
 * account is made again from what is typed now.
 */
export async function updatePaymentQrCode(id: number, details: Omit<PaymentQrDraft, "payload" | "source">) {
  const db = await database();
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<DbQr>("SELECT * FROM payment_qr_codes WHERE id = ?", [id]);
    if (!row) throw new Error("code not found");
    const saved = fromDb(row);
    const draft = { ...details, payload: saved.payload, source: saved.source };
    // An old picture has no payload yet: only its details change.
    const fields = saved.source === "scan" && !saved.payload ? { ...draft, accountNumber: details.accountNumber.trim(), accountName: details.accountName.trim(), label: details.label.trim() } : storedQrFields(draft);
    if (!fields) throw new Error("nothing to save");
    // Codes that were already the same (a merge of two people) can still be edited.
    const key = paymentAccountKey(fields);
    if (key && key !== paymentAccountKey(saved) && (await sameCodesInside(db, saved.counterpartyUid, fields, id)).length > 0) throw new PaymentQrExistsError("already saved");
    await db.runAsync("UPDATE payment_qr_codes SET label = ?, payload = ?, bank_id = ?, account_number = ?, account_name = ?, updated_at = ? WHERE id = ?", [
      fields.label,
      fields.payload,
      fields.bankId,
      fields.accountNumber,
      fields.accountName,
      new Date().toISOString(),
      id
    ]);
  });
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
export async function convertPaymentQrImage(id: number, read: Omit<PaymentQrDraft, "label" | "source">) {
  const db = await database();
  await db.runAsync(
    "UPDATE payment_qr_codes SET payload = ?, bank_id = ?, account_number = ?, account_name = ?, image_uri = '', decode_state = '', updated_at = ? WHERE id = ? AND payload = '' AND image_uri <> ''",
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
  return (await listPaymentQrCodes()).filter((code) => code.payload || code.source === "typed");
}

/**
 * A code read from a file. The bank and account of a VietQR always come from the code itself, and a
 * typed account's QR from its bank and number, whatever the file says: a copied account number
 * must be the one the QR pays. Null when there is nothing usable.
 */
export function qrFieldsFromFile(item: PaymentQrDraft): PaymentQrDraft | null {
  const fields = storedQrFields(item);
  if (!fields || fields.source === "typed" || fields.accountName) return fields;
  const parsed = parsePaymentQr(fields.payload);
  return parsed.kind === "vietqr" ? { ...fields, accountName: parsed.accountName } : fields;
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
 * as it is, unless `replace` (restoring a whole backup). An account the person already has in
 * another row, not from this file, is not added a second time.
 */
export async function importPaymentQrInside(db: Db, records: PaymentQrRecord[], replace = false) {
  const uids = new Set(records.map((item) => item.uid));
  for (const item of records) {
    const fields = item.uid && item.counterpartyUid ? qrFieldsFromFile(item) : null;
    if (!fields) continue;
    const here = await db.getFirstAsync<{ id: number }>("SELECT id FROM payment_qr_codes WHERE uid = ? AND deleted_at IS NULL", [item.uid]);
    if (!here && (await hasSameCodeInside(db, item.counterpartyUid, fields, uids))) continue;
    await db.runAsync(
      `INSERT INTO payment_qr_codes
         (uid, counterparty_uid, label, image_uri, payload, source, bank_id, account_number, account_name, usage, sort_order, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
       ON CONFLICT(uid) DO UPDATE SET
         counterparty_uid = excluded.counterparty_uid,
         label = excluded.label,
         image_uri = '',
         payload = excluded.payload,
         source = excluded.source,
         bank_id = excluded.bank_id,
         account_number = excluded.account_number,
         account_name = excluded.account_name,
         usage = excluded.usage,
         sort_order = excluded.sort_order,
         updated_at = excluded.updated_at,
         deleted_at = NULL
       ${replace ? "" : "WHERE excluded.updated_at > payment_qr_codes.updated_at"}`,
      [
        item.uid,
        item.counterpartyUid,
        fields.label,
        fields.payload,
        fields.source,
        fields.bankId,
        fields.accountNumber,
        fields.accountName,
        readPaymentQrUsage(item.usage),
        item.sortOrder,
        item.createdAt,
        item.updatedAt
      ]
    );
  }
}

/** Moves a QR code one place up (-1) or down (+1) in its person's list, never out of its usage group. */
export async function movePaymentQrCode(id: number, step: -1 | 1) {
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<{ counterparty_uid: string }>("SELECT counterparty_uid FROM payment_qr_codes WHERE id = ?", [id]);
    if (!row) return;
    const order = orderAfterMove(await personCodesInside(db, row.counterparty_uid), id, step);
    if (order) await saveOrderInside(db, order, now);
  });
}

/**
 * Marks an account as a favourite, normal, or no longer used, and puts it in its new place: a new
 * favourite at the top, an unused one at the end. Returns what it was, for Undo.
 */
export async function setPaymentQrUsage(id: number, usage: PaymentQrUsage) {
  const db = await database();
  const now = new Date().toISOString();
  let before: { usage: PaymentQrUsage; order: number[] } | null = null;
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<DbQr>("SELECT * FROM payment_qr_codes WHERE id = ? AND deleted_at IS NULL", [id]);
    if (!row) return;
    const codes = await personCodesInside(db, row.counterparty_uid);
    before = { usage: readPaymentQrUsage(row.usage), order: codes.map((code) => code.id) };
    await db.runAsync("UPDATE payment_qr_codes SET usage = ?, updated_at = ? WHERE id = ?", [usage, now, id]);
    await saveOrderInside(db, orderAfterUsage(codes, id, usage), now);
  });
  return before as { usage: PaymentQrUsage; order: number[] } | null;
}

/** Undo of setPaymentQrUsage: the usage and the whole list's order as they were. */
export async function undoPaymentQrUsage(id: number, before: { usage: PaymentQrUsage; order: number[] }) {
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync("UPDATE payment_qr_codes SET usage = ?, updated_at = ? WHERE id = ?", [before.usage, now, id]);
    for (const [position, itemId] of before.order.entries()) {
      await db.runAsync("UPDATE payment_qr_codes SET sort_order = ?, updated_at = ? WHERE id = ? AND sort_order <> ?", [position, now, itemId, position]);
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

/** Moves every QR code of one person to another (merging people), keeping their usage. Returns the moved ids. */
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
