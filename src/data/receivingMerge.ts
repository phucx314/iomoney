import { accountLast4, cleanDetails, detailsProblem } from "../domain/accounts";
import { freeAccountName } from "../domain/accountFromQr";
import { matchReceiving, readReceiving, ReceivingCandidate, ReceivingMergeSummary, receivingCandidate, receivingQr, StoredReceiving } from "../domain/receiving";
import { t } from "../i18n";
import { DbDetails, detailsFromDb } from "./accountRepository";
import { database } from "./database";
import { MyAccountRecord, oldMyAccountRecordsInside, oldReceivingFields, RECEIVING_MERGED_SETTING } from "./myAccountsRepository";
import { writeSafetyBackup } from "./nativeBackup";

/**
 * 2.36: Settings > My receiving accounts (my_payment_accounts) moves into Accounts & cards, once.
 * The user's real data is in both lists, so:
 * - A full backup is written first (in the app, and to the backup folder when one is chosen). If the
 *   one in the app cannot be written, nothing moves (request QRs read the old list meanwhile); it is
 *   tried again on the next start.
 * - Each old account goes onto the account it is (same kind, bank and full number; or the only one
 *   of that bank with just the same last 4, whose number is then filled in): receiving turns on with
 *   its QR and holder name. Its name, balance and records are not touched.
 * - One that is no account yet becomes a new account named after the user's label, else its bank
 *   ("Luong 2" when the name is taken), opening balance 0. One that could be more than one account,
 *   or whose bank the app does not know, becomes a new entry marked to be checked: nothing is
 *   guessed. One with no number at all is counted as skipped (it stays in the backup).
 * - The default carries over. Everything happens in one transaction with the flag that says it is
 *   done, so it never runs twice. The old table stays as it is (unused) as a fallback.
 * Old backups with "my_payment_qr" rows are moved the same way when restored or imported.
 */

type Db = Awaited<ReturnType<typeof database>>;

/** The summary waiting to be shown once ("Merged X, added Y, to check Z"); "" once shown. */
export const RECEIVING_MERGE_SUMMARY_SETTING = "receivingMergeSummary";

async function getSettingInside(db: Db, key: string) {
  return (await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = ?", [key]))?.value ?? null;
}

async function setSettingInside(db: Db, key: string, value: string, now: string) {
  await db.runAsync(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [key, value, now]
  );
}

type DbAccountRow = DbDetails & StoredReceiving & { id: number };

async function liveAccountsInside(db: Db) {
  const rows = await db.getAllAsync<DbAccountRow>(
    `SELECT id, name, kind, issuer, bank_id, account_number, last4, expiry, status, updated_at, receiving, receive_payload, receive_source, holder_name, receive_default
     FROM accounts WHERE deleted_at IS NULL ORDER BY id`
  );
  return rows.map((row) => {
    const details = detailsFromDb(row);
    return { id: row.id, ...details, receiving: readReceiving(row, details.kind) };
  });
}

/**
 * Moves old receiving accounts (from the old table or an old backup) onto the accounts, in the
 * caller's transaction. Returns what it did. Nothing is dropped quietly: an account the app cannot
 * fully read (an unknown bank, a label that looks like a card number) is added to be checked, and
 * one with no number at all is counted as skipped (it stays in the backup taken before). Running it
 * again with the same accounts changes nothing more: each one then matches the account it went onto.
 */
export async function mergeReceivingInside(db: Db, records: MyAccountRecord[], now: string): Promise<ReceivingMergeSummary> {
  const summary: ReceivingMergeSummary = { merged: 0, added: 0, review: 0, skipped: 0 };
  let defaultId: number | null = null;
  for (const record of records) {
    const fields = oldReceivingFields(record);
    const candidate = fields ? receivingCandidate(fields, t("Bank account")) : null;
    if (!fields || !candidate) {
      summary.skipped += 1;
      continue;
    }
    const scanned = fields.source === "scan" ? fields.payload : "";
    const accounts = await liveAccountsInside(db);
    const match = matchReceiving(candidate, accounts);
    const target = match.type === "exact" || match.type === "last4" ? accounts.find((account) => account.id === match.id) : undefined;
    let id: number;
    if (target) {
      id = target.id;
      const number = match.type === "last4" ? candidate.accountNumber : target.accountNumber;
      if (match.type === "last4") await db.runAsync("UPDATE accounts SET account_number = ?, last4 = ?, updated_at = ? WHERE id = ?", [number, accountLast4(number), now, id]);
      if (!target.receiving.on) {
        const qr = receivingQr({ ...target, accountNumber: number }, scanned) ?? { payload: fields.payload, source: fields.source };
        await db.runAsync("UPDATE accounts SET receiving = 1, receive_payload = ?, receive_source = ?, holder_name = ?, updated_at = ? WHERE id = ?", [
          qr.payload,
          qr.source,
          fields.accountName.trim() || target.receiving.holderName,
          now,
          id
        ]);
      } else if (!target.receiving.holderName && fields.accountName.trim()) {
        await db.runAsync("UPDATE accounts SET holder_name = ?, updated_at = ? WHERE id = ?", [fields.accountName.trim(), now, id]);
      }
      summary.merged += 1;
    } else {
      // Several accounts it could be, or a bank the app does not know: added, for the user to check.
      let review = match.type === "ambiguous" || !candidate.knownBank;
      let details = newAccountDetails(candidate, candidate.suggestedName, candidate.issuer, await allNamesInside(db));
      if (detailsProblem(details)) {
        // A label or bank name that cannot be saved as it is (it looks like a card number): the bank's name, to be checked.
        review = true;
        details = newAccountDetails(candidate, candidate.knownBank ? candidate.issuer : t("Bank account"), candidate.knownBank ? candidate.issuer : "", await allNamesInside(db));
      }
      if (detailsProblem(details)) {
        summary.skipped += 1;
        continue;
      }
      const qr = receivingQr(details, scanned) ?? { payload: fields.payload, source: fields.source };
      const inserted = await db.runAsync(
        `INSERT INTO accounts (name, opening_balance, kind, issuer, bank_id, account_number, last4, expiry, status, receiving, receive_payload, receive_source, holder_name, receive_default, needs_review, created_at, updated_at, deleted_at)
         VALUES (?, 0, ?, ?, ?, ?, ?, '', 'active', 1, ?, ?, ?, 0, ?, ?, ?, NULL)`,
        [details.name, details.kind, details.issuer, details.bankId, details.accountNumber, details.last4, qr.payload, qr.source, fields.accountName.trim(), review ? 1 : 0, now, now]
      );
      id = Number(inserted.lastInsertRowId);
      if (review) summary.review += 1;
      else summary.added += 1;
    }
    if (fields.isDefault) defaultId = id;
  }
  if (defaultId !== null) {
    await db.runAsync("UPDATE accounts SET receive_default = 0 WHERE receive_default = 1 AND id <> ?", [defaultId]);
    await db.runAsync("UPDATE accounts SET receive_default = 1 WHERE id = ?", [defaultId]);
  }
  return summary;
}

/** Every name, a removed account's too (names are unique in the table). */
async function allNamesInside(db: Db) {
  return (await db.getAllAsync<{ name: string }>("SELECT name FROM accounts")).map((row) => row.name);
}

/** A new account for an old receiving account: a free name ("Luong 2" when "Luong" is taken), active. */
function newAccountDetails(candidate: ReceivingCandidate, name: string, issuer: string, names: string[]) {
  return cleanDetails({
    name: freeAccountName(name.trim() || t("Bank account"), names),
    kind: candidate.kind,
    issuer,
    bankId: candidate.bankId,
    accountNumber: candidate.accountNumber,
    last4: candidate.last4,
    expiry: "",
    status: "active"
  });
}

/** Keeps the summary to show once; an earlier one not shown yet is added to. */
export async function keepMergeSummaryInside(db: Db, summary: ReceivingMergeSummary, now: string) {
  if (summary.merged + summary.added + summary.review + summary.skipped === 0) return;
  const before = readMergeSummary(await getSettingInside(db, RECEIVING_MERGE_SUMMARY_SETTING));
  const total = before
    ? { merged: before.merged + summary.merged, added: before.added + summary.added, review: before.review + summary.review, skipped: before.skipped + summary.skipped }
    : summary;
  await setSettingInside(db, RECEIVING_MERGE_SUMMARY_SETTING, JSON.stringify(total), now);
}

export function readMergeSummary(raw: string | null): ReceivingMergeSummary | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<ReceivingMergeSummary>;
    const count = (n: unknown) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.round(n) : 0);
    return { merged: count(value.merged), added: count(value.added), review: count(value.review), skipped: count(value.skipped) };
  } catch {
    return null;
  }
}

/** The summary waiting to be shown, cleared as it is read (it shows once). */
export async function takeMergeSummary() {
  const db = await database();
  const raw = await getSettingInside(db, RECEIVING_MERGE_SUMMARY_SETTING);
  if (!raw) return null;
  await setSettingInside(db, RECEIVING_MERGE_SUMMARY_SETTING, "", new Date().toISOString());
  return readMergeSummary(raw);
}

/**
 * On start: the one-time move, when it has not happened yet. `folderBackup` writes a backup to the
 * user's backup folder when one is chosen (best effort: the copy in the app is the one required).
 * Returns what it did, or null when there was nothing to do (or the backup could not be written).
 */
export async function mergeOldReceivingAccounts(db: Db, folderBackup?: () => Promise<unknown>): Promise<ReceivingMergeSummary | null> {
  if ((await getSettingInside(db, RECEIVING_MERGED_SETTING)) === "1") return null;
  const records = await oldMyAccountRecordsInside(db);
  if (records.length > 0) {
    try {
      await writeSafetyBackup(db, "iomoney-before-receiving-merge");
    } catch {
      // Without a backup nothing is moved; request QRs read the old list until the next start.
      return null;
    }
    if (folderBackup) await folderBackup().catch(() => undefined);
  }
  let summary: ReceivingMergeSummary | null = null;
  await db.withTransactionAsync(async () => {
    // Checked again inside: two starts at once never move the accounts twice.
    if ((await getSettingInside(db, RECEIVING_MERGED_SETTING)) === "1") return;
    const now = new Date().toISOString();
    summary = await mergeReceivingInside(db, records, now);
    await keepMergeSummaryInside(db, summary, now);
    await setSettingInside(db, RECEIVING_MERGED_SETTING, "1", now);
  });
  return summary;
}

/** An imported CSV's old receiving accounts ("my_payment_qr" rows), moved like the old list; after the file's account details. */
export async function importOldReceivingAccounts(records: MyAccountRecord[]) {
  if (records.length === 0) return null;
  const db = await database();
  let summary: ReceivingMergeSummary | null = null;
  await db.withTransactionAsync(async () => {
    const now = new Date().toISOString();
    summary = await mergeReceivingInside(db, records, now);
    await keepMergeSummaryInside(db, summary, now);
  });
  return summary as ReceivingMergeSummary | null;
}
