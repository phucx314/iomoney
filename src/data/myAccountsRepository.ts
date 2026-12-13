import { MyAccount } from "../domain/types";
import { parsePaymentQr, paymentAccountKey } from "../domain/vietqr";
import { database } from "./database";
import { PaymentQrDraft, storedQrFields } from "./paymentQrRepository";

/**
 * The user's own accounts, to be paid back into (Settings > My receiving accounts). A table of their
 * own rather than payment_qr_codes with a special owner: those rows belong to people, and are moved
 * when people are merged, written to each person's contacts backup and listed on their pages. Here
 * nothing can mix the two lists up. What is stored is the same: the QR's text, or a typed account
 * whose QR is made from it (storedQrFields). Rows are only soft deleted.
 */

type Db = Awaited<ReturnType<typeof database>>;

export const MY_ACCOUNTS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS my_payment_accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uid TEXT NOT NULL UNIQUE,
    label TEXT NOT NULL DEFAULT '',
    payload TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT 'scan',
    bank_id TEXT,
    account_number TEXT NOT NULL DEFAULT '',
    account_name TEXT NOT NULL DEFAULT '',
    is_default INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );`;

type DbAccount = {
  id: number;
  uid: string;
  label: string;
  payload: string;
  source: string;
  bank_id: string | null;
  account_number: string;
  account_name: string;
  is_default: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

/** An own account as it is written to backups. */
export type MyAccountRecord = Omit<MyAccount, "id">;

/** The same QR or account is already one of mine. */
export class MyAccountExistsError extends Error {}

function fromDb(row: DbAccount): MyAccount {
  return {
    id: row.id,
    uid: row.uid,
    label: row.label,
    payload: row.payload,
    source: row.source === "typed" ? "typed" : "scan",
    bankId: row.bank_id,
    accountNumber: row.account_number,
    accountName: row.account_name,
    isDefault: row.is_default === 1,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function makeMyAccountUid() {
  return `me-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

async function listInside(db: Db) {
  const rows = await db.getAllAsync<DbAccount>("SELECT * FROM my_payment_accounts WHERE deleted_at IS NULL ORDER BY sort_order, id");
  return rows.map(fromDb);
}

/** My live accounts in my order. */
export async function listMyAccounts(): Promise<MyAccount[]> {
  return listInside(await database());
}

/** True when one of my live accounts (other than `exceptId`) has the same QR or the same account. */
export async function sameAccountInside(db: Db, fields: PaymentQrDraft, exceptId = 0) {
  const key = paymentAccountKey(fields);
  return (await listInside(db)).some((row) => row.id !== exceptId && ((fields.payload !== "" && row.payload === fields.payload) || (key !== "" && paymentAccountKey(row) === key)));
}

/** Adds an account at the end of my list; the first one is the default. Refuses the same account twice. */
export async function addMyAccount(draft: PaymentQrDraft) {
  const fields = storedQrFields(draft);
  if (!fields) throw new Error("nothing to save");
  const db = await database();
  const now = new Date().toISOString();
  let id = 0;
  await db.withTransactionAsync(async () => {
    if (await sameAccountInside(db, fields)) throw new MyAccountExistsError("already saved");
    id = await insertMyAccountInside(db, fields, now);
  });
  return id;
}

/** Writes fields already checked by storedQrFields at the end of my list; the first live one is the default. */
export async function insertMyAccountInside(db: Db, fields: PaymentQrDraft, now: string) {
  const state = await db.getFirstAsync<{ next: number | null; defaults: number }>(
    "SELECT MAX(sort_order) + 1 AS next, SUM(CASE WHEN is_default = 1 THEN 1 ELSE 0 END) AS defaults FROM my_payment_accounts WHERE deleted_at IS NULL"
  );
  const result = await db.runAsync(
    `INSERT INTO my_payment_accounts
       (uid, label, payload, source, bank_id, account_number, account_name, is_default, sort_order, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    [makeMyAccountUid(), fields.label, fields.payload, fields.source, fields.bankId, fields.accountNumber, fields.accountName, state?.defaults ? 0 : 1, state?.next ?? 0, now, now]
  );
  return Number(result.lastInsertRowId);
}

/**
 * Edits an account's details. A scanned QR never changes, nor the bank and account it pays; the QR
 * of a typed account is made again from what is typed now.
 */
export async function updateMyAccount(id: number, details: Omit<PaymentQrDraft, "payload" | "source">) {
  const db = await database();
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<DbAccount>("SELECT * FROM my_payment_accounts WHERE id = ?", [id]);
    if (!row) throw new Error("account not found");
    const saved = fromDb(row);
    const fields = storedQrFields({ ...details, payload: saved.payload, source: saved.source });
    if (!fields) throw new Error("nothing to save");
    if (await sameAccountInside(db, fields, id)) throw new MyAccountExistsError("already saved");
    await db.runAsync("UPDATE my_payment_accounts SET label = ?, payload = ?, bank_id = ?, account_number = ?, account_name = ?, updated_at = ? WHERE id = ?", [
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

/**
 * Makes this account the default. Every other row loses the mark, those in Trash too, so bringing
 * one back never makes two defaults. Returns the account that was the default before (for Undo).
 */
export async function setDefaultMyAccount(id: number) {
  const db = await database();
  const now = new Date().toISOString();
  let before: number | null = null;
  await db.withTransactionAsync(async () => {
    const old = await db.getFirstAsync<{ id: number }>("SELECT id FROM my_payment_accounts WHERE is_default = 1 AND deleted_at IS NULL ORDER BY sort_order, id");
    before = old?.id ?? null;
    await db.runAsync("UPDATE my_payment_accounts SET is_default = 0, updated_at = ? WHERE is_default = 1 AND id <> ?", [now, id]);
    await db.runAsync("UPDATE my_payment_accounts SET is_default = 1, updated_at = ? WHERE id = ? AND is_default = 0", [now, id]);
  });
  return before as number | null;
}

/** To Trash (soft delete); restoreMyAccount brings it back. */
export async function deleteMyAccount(id: number) {
  const db = await database();
  const now = new Date().toISOString();
  await db.runAsync("UPDATE my_payment_accounts SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, id]);
}

export async function restoreMyAccount(id: number) {
  const db = await database();
  await db.runAsync("UPDATE my_payment_accounts SET deleted_at = NULL, updated_at = ? WHERE id = ?", [new Date().toISOString(), id]);
}

// ---------------------------------------------------------------------------
// Backup
// ---------------------------------------------------------------------------

export async function allMyAccountsForExport(): Promise<MyAccountRecord[]> {
  return (await listMyAccounts()).map(({ id: _id, ...record }) => record);
}

/** An account read from a file, checked as a saved one is (the bank and number of a VietQR come from the code); null when unusable. */
function fieldsFromFile(item: MyAccountRecord): PaymentQrDraft | null {
  const fields = storedQrFields(item);
  if (!fields || fields.source === "typed" || fields.accountName) return fields;
  const parsed = parsePaymentQr(fields.payload);
  return parsed.kind === "vietqr" ? { ...fields, accountName: parsed.accountName } : fields;
}

/** Accounts from an imported CSV. */
export async function importMyAccounts(records: MyAccountRecord[]) {
  const db = await database();
  await db.withTransactionAsync(async () => {
    await importMyAccountsInside(db, records);
  });
}

/**
 * Writes accounts from a backup, by uid. One here with a newer change stays as it is, unless
 * `replace` (restoring a whole backup). An account I already have in another row is not added twice.
 * Accounts not in the file stay.
 */
export async function importMyAccountsInside(db: Db, records: MyAccountRecord[], replace = false) {
  const uids = new Set(records.map((item) => item.uid));
  for (const item of records) {
    const fields = item.uid ? fieldsFromFile(item) : null;
    if (!fields) continue;
    const here = await db.getFirstAsync<{ id: number }>("SELECT id FROM my_payment_accounts WHERE uid = ? AND deleted_at IS NULL", [item.uid]);
    if (!here) {
      const key = paymentAccountKey(fields);
      const same = (await listInside(db)).some((row) => !uids.has(row.uid) && ((fields.payload !== "" && row.payload === fields.payload) || (key !== "" && paymentAccountKey(row) === key)));
      if (same) continue;
    }
    await db.runAsync(
      `INSERT INTO my_payment_accounts
         (uid, label, payload, source, bank_id, account_number, account_name, is_default, sort_order, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
       ON CONFLICT(uid) DO UPDATE SET
         label = excluded.label,
         payload = excluded.payload,
         source = excluded.source,
         bank_id = excluded.bank_id,
         account_number = excluded.account_number,
         account_name = excluded.account_name,
         is_default = excluded.is_default,
         sort_order = excluded.sort_order,
         updated_at = excluded.updated_at,
         deleted_at = NULL
       ${replace ? "" : "WHERE excluded.updated_at > my_payment_accounts.updated_at"}`,
      [item.uid, fields.label, fields.payload, fields.source, fields.bankId, fields.accountNumber, fields.accountName, item.isDefault ? 1 : 0, item.sortOrder, item.createdAt, item.updatedAt]
    );
  }
  // A file's default wins over the one here: one default at most.
  const defaults = await db.getAllAsync<{ id: number; uid: string }>("SELECT id, uid FROM my_payment_accounts WHERE is_default = 1 AND deleted_at IS NULL ORDER BY sort_order, id");
  if (defaults.length > 1) {
    const keep = defaults.find((row) => uids.has(row.uid)) ?? defaults[0];
    await db.runAsync("UPDATE my_payment_accounts SET is_default = 0 WHERE is_default = 1 AND id <> ?", [keep.id]);
  }
}
