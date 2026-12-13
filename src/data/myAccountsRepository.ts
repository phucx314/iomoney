import { readBankId, readKind, readStatus } from "../domain/accounts";
import { asMyAccount, OldReceiving, readReceiving, StoredReceiving } from "../domain/receiving";
import { MyAccount } from "../domain/types";
import { parsePaymentQr } from "../domain/vietqr";
import { database } from "./database";
import { storedQrFields } from "./paymentQrRepository";

/**
 * The user's own accounts people pay into, for request QRs (domain/requestQr.ts). Since 2.36 they
 * are the bank accounts and e-wallets in Accounts & cards with receiving on (accounts table,
 * domain/receiving.ts). Before that they were a list of their own, my_payment_accounts: the table
 * is kept as it was (no longer written) for a few versions, and its rows were moved once
 * (receivingMerge.ts). Old backups still carry those rows ("my_payment_qr"): they are read here and
 * moved the same way.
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

/** Set once the old list was moved into Accounts & cards (receivingMerge.ts). */
export const RECEIVING_MERGED_SETTING = "receivingAccountsMerged";

/** An old receiving account as backups before 2.36 wrote it. */
export type MyAccountRecord = Omit<MyAccount, "id">;

type DbOldAccount = {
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

/** The old list's live rows, in its order (for the move, and for backups written before it). */
export async function oldMyAccountRecordsInside(db: Db): Promise<MyAccountRecord[]> {
  const rows = await db.getAllAsync<DbOldAccount>("SELECT * FROM my_payment_accounts WHERE deleted_at IS NULL ORDER BY sort_order, id");
  return rows.map((row) => ({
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
  }));
}

/** An old record checked as a saved code is (the bank and number of a VietQR come from the code, and its holder name); null when unusable. */
export function oldReceivingFields(item: MyAccountRecord): OldReceiving | null {
  if (!item || typeof item !== "object") return null;
  const fields = storedQrFields({
    payload: typeof item.payload === "string" ? item.payload : "",
    source: item.source === "typed" ? "typed" : "scan",
    bankId: typeof item.bankId === "string" ? item.bankId : null,
    accountNumber: typeof item.accountNumber === "string" ? item.accountNumber : "",
    accountName: typeof item.accountName === "string" ? item.accountName : "",
    label: typeof item.label === "string" ? item.label : ""
  });
  if (!fields) return null;
  const parsed = fields.source === "scan" && !fields.accountName ? parsePaymentQr(fields.payload) : null;
  const accountName = parsed?.kind === "vietqr" ? parsed.accountName : fields.accountName;
  return { ...fields, accountName, isDefault: item.isDefault === true };
}

type DbReceiving = StoredReceiving & {
  id: number;
  name: string;
  kind: string;
  issuer: string;
  bank_id: string;
  account_number: string;
  status: string;
  created_at: string;
  updated_at: string;
};

/**
 * My accounts people can pay into now: live bank accounts and e-wallets with receiving on, still in
 * use (not locked or closed). The default first, then by name.
 */
export async function listMyAccounts(): Promise<MyAccount[]> {
  const db = await database();
  // Not moved yet (its backup could not be written): the old list still asks to be paid, read only.
  if (!(await isMerged(db))) return (await oldMyAccountRecordsInside(db)).map((record, index) => ({ ...record, id: -(index + 1), sortOrder: index }));
  const rows = await db.getAllAsync<DbReceiving>(
    `SELECT id, name, kind, issuer, bank_id, account_number, status, created_at, updated_at, receiving, receive_payload, receive_source, holder_name, receive_default
     FROM accounts WHERE deleted_at IS NULL AND receiving = 1
     ORDER BY receive_default DESC, name COLLATE NOCASE, id`
  );
  return rows
    .map((row) => {
      const kind = readKind(row.kind, row.name);
      return { row, kind, receiving: readReceiving(row, kind) };
    })
    .filter(({ row, receiving }) => receiving.on && readStatus(row.status) === "active")
    .map(({ row, receiving }, index) =>
      asMyAccount(
        { id: row.id, name: row.name, bankId: readBankId(row.bank_id, row.issuer ?? ""), accountNumber: row.account_number ?? "", receiving, createdAt: row.created_at, updatedAt: row.updated_at },
        index
      )
    );
}

/**
 * Old receiving accounts for a backup: only while they have not been moved yet (the backup taken
 * right before the move keeps them). After it they live in the accounts' own records.
 */
export async function allMyAccountsForExport(): Promise<MyAccountRecord[]> {
  const db = await database();
  return (await isMerged(db)) ? [] : oldMyAccountRecordsInside(db);
}

async function isMerged(db: Db) {
  return (await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = ?", [RECEIVING_MERGED_SETTING]))?.value === "1";
}
