import { Directory, File } from "expo-file-system";
import { BackupSnapshot } from "../domain/types";
import { localDateKey } from "../shared/date";
import { upsertCategoryMetadataInside } from "./categoryRepository";
import { iomoneyCsvVersion, parseIOMoneyCsv } from "./csv";
import { database, markDatabaseActivity } from "./database";
import { importNativeCounterpartiesInside, importNativeDebtPaymentsInside, importNativeDebtsInside } from "./debtRepository";
import { buildNativeCsv } from "./nativeBackup";
import { keepMergeSummaryInside, mergeReceivingInside } from "./receivingMerge";
import { importSubscriptionSharingInside, importSubscriptionsInside } from "./subscriptionRepository";
import { importChallengesInside } from "./challengeRepository";
import { importAccountDetailsInside } from "./accountRepository";
import { importPaymentQrInside } from "./paymentQrRepository";
import { createNotification } from "./notificationRepository";
import { importNativeTransactionsInside } from "./transactionsRepository";
import { t } from "../i18n";

/**
 * Daily CSV backup into a folder the user picks (Android: Storage Access Framework, so
 * the files live outside the app and survive an uninstall).
 *
 * - Runs at most once per local day, the first time the app is opened (and from a
 *   background task as a fallback). Skips the day when nothing changed since the last
 *   backup; "Back up now" always writes.
 * - Keeps the 30 newest backups. A file is only ever deleted when its name matches the
 *   app's pattern, it is recorded in backup_snapshots, and it is in the configured folder.
 * - Writes, reads the size back, records it, and only then prunes. Any failure deletes the
 *   half-written file, records the error and prunes nothing.
 */

export const BACKUP_KEEP = 30;
export const BACKUP_NAME_RE = /^IOMoney-backup-\d{4}-\d{2}-\d{2}_\d{4}( \(\d+\))?\.csv$/;
const LOCK_MS = 10 * 60 * 1000;

export const AUTO_BACKUP_SETTINGS = {
  enabled: "autoBackupEnabled",
  dirUri: "autoBackupDirUri",
  lastSuccessDate: "autoBackupLastSuccessDate",
  lastStamp: "autoBackupLastDataStamp",
  runningAt: "autoBackupRunningAt",
  lastStatus: "autoBackupLastStatus"
} as const;

/** pre_migration: before a one-time change to the data on update (2.36: receiving accounts moved into Accounts & cards). */
export type BackupKind = "manual" | "auto" | "pre_restore" | "pre_migration";

export type BackupRunStatus = {
  at: string;
  status: "ok" | "no_changes" | "error" | "skipped";
  message: string;
  recordCount: number;
};

export type AutoBackupState = {
  enabled: boolean;
  dirUri: string | null;
  dirName: string | null;
  lastStatus: BackupRunStatus | null;
  /** Failing for 3 runs in a row, or no good backup in 7 days while enabled. */
  unhealthy: boolean;
  /** Backups saved inside the app by older versions (lost on uninstall). */
  legacySandboxCount: number;
};

type Db = Awaited<ReturnType<typeof database>>;

export function backupFileName(date = new Date()) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `IOMoney-backup-${localDateKey(date)}_${pad(date.getHours())}${pad(date.getMinutes())}.csv`;
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

async function getSettingInside(db: Db, key: string) {
  return (await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = ?", [key]))?.value ?? null;
}

async function setSettingInside(db: Db, key: string, value: string) {
  await db.runAsync(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [key, value, new Date().toISOString()]
  );
}

export async function getAutoBackupState(): Promise<AutoBackupState> {
  const db = await database();
  const [enabled, dirUri, lastStatusRaw] = await Promise.all([
    getSettingInside(db, AUTO_BACKUP_SETTINGS.enabled),
    getSettingInside(db, AUTO_BACKUP_SETTINGS.dirUri),
    getSettingInside(db, AUTO_BACKUP_SETTINGS.lastStatus)
  ]);
  const lastStatus = lastStatusRaw ? (JSON.parse(lastStatusRaw) as BackupRunStatus) : null;
  const recent = await db.getAllAsync<{ status: string; created_at: string }>(
    "SELECT status, created_at FROM backup_snapshots WHERE deleted_at IS NULL AND kind IN ('auto', 'manual') ORDER BY created_at DESC, id DESC LIMIT 3"
  );
  const lastOk = await db.getFirstAsync<{ created_at: string }>(
    "SELECT created_at FROM backup_snapshots WHERE deleted_at IS NULL AND status = 'ok' AND dir_uri IS NOT NULL ORDER BY created_at DESC LIMIT 1"
  );
  const legacy = await db.getFirstAsync<{ total: number }>(
    "SELECT COUNT(*) AS total FROM backup_snapshots WHERE deleted_at IS NULL AND dir_uri IS NULL AND status = 'ok'"
  );
  const isEnabled = enabled === "1";
  const threeFailures = recent.length === 3 && recent.every((row) => row.status === "error");
  const sevenDays = 7 * 24 * 60 * 60 * 1000;
  const stale = isEnabled && (!lastOk || Date.now() - Date.parse(lastOk.created_at) > sevenDays);
  return {
    enabled: isEnabled,
    dirUri,
    dirName: dirUri ? folderLabel(dirUri) : null,
    lastStatus,
    unhealthy: isEnabled && (threeFailures || stale),
    legacySandboxCount: legacy?.total ?? 0
  };
}

/** A readable name for a SAF tree uri (".../tree/primary%3ADocuments%2FIOMoney" -> "Documents/IOMoney"). */
export function folderLabel(uri: string) {
  const decoded = decodeURIComponent(uri);
  const tree = decoded.split("/tree/").pop() ?? decoded;
  const path = tree.includes(":") ? tree.slice(tree.indexOf(":") + 1) : tree;
  return path.replace(/\/document\/.*$/, "") || t("Selected folder");
}

export async function setAutoBackupEnabled(enabled: boolean) {
  const db = await database();
  await setSettingInside(db, AUTO_BACKUP_SETTINGS.enabled, enabled ? "1" : "0");
}

export async function setAutoBackupDir(uri: string) {
  const db = await database();
  await setSettingInside(db, AUTO_BACKUP_SETTINGS.dirUri, uri);
}

// ---------------------------------------------------------------------------
// Running a backup
// ---------------------------------------------------------------------------

/**
 * What the data looks like, cheaply: newest change plus row counts (so deletes and
 * purges count as changes too). Same stamp = nothing to back up.
 */
async function dataStamp(db: Db) {
  const row = await db.getFirstAsync<Record<string, string | number | null>>(
    `SELECT
       (SELECT MAX(updated_at) FROM transactions) AS t,
       (SELECT COUNT(*) FROM transactions) AS tc,
       (SELECT MAX(updated_at) FROM debts) AS d,
       (SELECT COUNT(*) FROM debts) AS dc,
       (SELECT MAX(updated_at) FROM debt_payments) AS p,
       (SELECT COUNT(*) FROM debt_payments) AS pc,
       (SELECT MAX(updated_at) FROM counterparties) AS c,
       (SELECT COUNT(*) FROM counterparties) AS cc,
       (SELECT MAX(updated_at) FROM category_meta) AS m,
       (SELECT COUNT(*) FROM category_meta) AS mc,
       (SELECT MAX(updated_at) FROM payment_qr_codes) AS q,
       (SELECT COUNT(*) FROM payment_qr_codes) AS qc,
       (SELECT MAX(updated_at) FROM my_payment_accounts) AS a,
       (SELECT COUNT(*) FROM my_payment_accounts) AS ac,
       (SELECT MAX(updated_at) FROM accounts) AS ad,
       (SELECT COUNT(*) FROM accounts) AS adc,
       (SELECT MAX(updated_at) FROM subscriptions) AS s,
       (SELECT COUNT(*) FROM subscriptions) AS sc,
       (SELECT MAX(updated_at) FROM subscription_payments) AS sp,
       (SELECT COUNT(*) FROM subscription_payments) AS spc,
       (SELECT MAX(updated_at) FROM subscription_members) AS sm,
       (SELECT COUNT(*) FROM subscription_members) AS smc,
       (SELECT COUNT(*) FROM subscription_share_debts) AS ssc,
       (SELECT MAX(updated_at) FROM challenges) AS ch,
       (SELECT COUNT(*) FROM challenges) AS chc,
       (SELECT COUNT(*) FROM rewards_unlocked) AS rc`
  );
  return JSON.stringify(row ?? {});
}

/** Called on app start / foreground and from the background task. Does nothing unless due. */
export async function runAutoBackupIfDue(): Promise<BackupRunStatus | null> {
  const db = await database();
  if ((await getSettingInside(db, AUTO_BACKUP_SETTINGS.enabled)) !== "1") return null;
  if ((await getSettingInside(db, AUTO_BACKUP_SETTINGS.lastSuccessDate)) === localDateKey()) return null;
  return runBackup("auto");
}

/** A backup into the chosen folder before a one-time change; nothing (and no warning) when no folder is chosen. */
export async function backupToFolderIfChosen(note: string) {
  const db = await database();
  if (!(await getSettingInside(db, AUTO_BACKUP_SETTINGS.dirUri))) return null;
  return runBackup("pre_migration", note);
}

/**
 * Writes one backup. `auto` skips when another run holds the lock or nothing changed;
 * `manual` and `pre_restore` always write.
 */
export async function runBackup(kind: BackupKind, note = ""): Promise<BackupRunStatus> {
  const db = await database();
  const now = new Date();
  const runningAt = await getSettingInside(db, AUTO_BACKUP_SETTINGS.runningAt);
  if (kind === "auto" && runningAt && now.getTime() - Date.parse(runningAt) < LOCK_MS) {
    return { at: now.toISOString(), status: "skipped", message: t("Another backup is running."), recordCount: 0 };
  }
  await setSettingInside(db, AUTO_BACKUP_SETTINGS.runningAt, now.toISOString());
  markDatabaseActivity("backup", true);
  try {
    const stamp = await dataStamp(db);
    if (kind === "auto" && stamp === (await getSettingInside(db, AUTO_BACKUP_SETTINGS.lastStamp))) {
      const status: BackupRunStatus = { at: now.toISOString(), status: "no_changes", message: t("No changes since the last backup."), recordCount: 0 };
      await setSettingInside(db, AUTO_BACKUP_SETTINGS.lastSuccessDate, localDateKey(now));
      await setSettingInside(db, AUTO_BACKUP_SETTINGS.lastStatus, JSON.stringify(status));
      return status;
    }
    const dirUri = await getSettingInside(db, AUTO_BACKUP_SETTINGS.dirUri);
    if (!dirUri) return await recordFailure(db, kind, t("No backup folder chosen."), now);
    const result = await writeBackupFile(db, dirUri, kind, note, now);
    if (!result.ok) return await recordFailure(db, kind, result.message, now);
    await setSettingInside(db, AUTO_BACKUP_SETTINGS.lastStamp, stamp);
    if (kind === "manual" || kind === "auto") await setSettingInside(db, AUTO_BACKUP_SETTINGS.lastSuccessDate, localDateKey(now));
    const status: BackupRunStatus = { at: now.toISOString(), status: "ok", message: result.filename, recordCount: result.recordCount };
    await setSettingInside(db, AUTO_BACKUP_SETTINGS.lastStatus, JSON.stringify(status));
    await pruneOldBackups(db, dirUri);
    return status;
  } catch (error) {
    return recordFailure(db, kind, error instanceof Error ? error.message : t("Backup failed."), now);
  } finally {
    markDatabaseActivity("backup", false);
    await setSettingInside(db, AUTO_BACKUP_SETTINGS.runningAt, "");
  }
}

async function writeBackupFile(db: Db, dirUri: string, kind: BackupKind, note: string, now: Date) {
  let file: File | null = null;
  try {
    const { csv, recordCount } = await buildNativeCsv();
    const directory = new Directory(dirUri);
    if (!directory.exists) return { ok: false as const, message: t("Lost access to the backup folder. Choose it again.") };
    file = directory.createFile(backupFileName(now), "text/csv");
    file.write(csv);
    const expected = utf8Length(csv);
    const size = new File(file.uri).size ?? 0;
    if (size !== expected) throw new Error(t("Backup file is {{size}} bytes, expected {{expected}}.", { size, expected }));
    // SAF may rename a clash to "name (1).csv": record the real name.
    const filename = file.name;
    await db.runAsync(
      `INSERT INTO backup_snapshots (filename, uri, record_count, created_at, deleted_at, kind, status, bytes, dir_uri, note)
       VALUES (?, ?, ?, ?, NULL, ?, 'ok', ?, ?, ?)`,
      [filename, file.uri, recordCount, now.toISOString(), kind, size, dirUri, note]
    );
    return { ok: true as const, filename, recordCount };
  } catch (error) {
    try {
      if (file?.exists) file.delete();
    } catch {
      // The failure is reported below; a leftover partial file is harmless.
    }
    return { ok: false as const, message: describeWriteError(error) };
  }
}

async function recordFailure(db: Db, kind: BackupKind, message: string, now: Date): Promise<BackupRunStatus> {
  await db.runAsync(
    `INSERT INTO backup_snapshots (filename, uri, record_count, created_at, deleted_at, kind, status, bytes, dir_uri, note)
     VALUES ('', '', 0, ?, NULL, ?, 'error', 0, ?, ?)`,
    [now.toISOString(), kind, await getSettingInside(db, AUTO_BACKUP_SETTINGS.dirUri), message]
  );
  const status: BackupRunStatus = { at: now.toISOString(), status: "error", message, recordCount: 0 };
  await setSettingInside(db, AUTO_BACKUP_SETTINGS.lastStatus, JSON.stringify(status));
  // Errors are kept as an in-app warning; a successful backup never notifies.
  await createNotification({ type: "warning", message: t("Backup failed: {{reason}}", { reason: message }) });
  return status;
}

function describeWriteError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  if (/permission|security|denied/i.test(message)) return t("Lost access to the backup folder. Choose it again.");
  if (/space|ENOSPC|full/i.test(message)) return t("Not enough storage space.");
  return message || t("Could not write the backup file.");
}

/**
 * Keeps the BACKUP_KEEP newest good backups in the configured folder. Older ones are
 * deleted only if all three hold: name matches the app's pattern, recorded here, and
 * in this folder. A recorded file that is gone from disk is marked "lost".
 */
async function pruneOldBackups(db: Db, dirUri: string) {
  const rows = await db.getAllAsync<{ id: number; filename: string; uri: string }>(
    `SELECT id, filename, uri FROM backup_snapshots
     WHERE deleted_at IS NULL AND status = 'ok' AND dir_uri = ?
     ORDER BY created_at DESC, id DESC`,
    [dirUri]
  );
  if (rows.length <= BACKUP_KEEP) return;
  const inFolder = new Map<string, File>();
  for (const entry of new Directory(dirUri).list()) {
    if (entry instanceof File) inFolder.set(entry.uri, entry);
  }
  const now = new Date().toISOString();
  for (const row of rows.slice(BACKUP_KEEP)) {
    if (!BACKUP_NAME_RE.test(row.filename)) continue;
    const file = inFolder.get(row.uri);
    if (!file) {
      await db.runAsync("UPDATE backup_snapshots SET status = 'lost' WHERE id = ?", [row.id]);
      continue;
    }
    file.delete();
    await db.runAsync("UPDATE backup_snapshots SET deleted_at = ? WHERE id = ?", [now, row.id]);
  }
}

export async function listBackups(limit = 60): Promise<Array<BackupSnapshot & { kind: BackupKind; status: string; bytes: number; note: string }>> {
  const db = await database();
  const rows = await db.getAllAsync<{
    id: number;
    filename: string;
    uri: string;
    record_count: number;
    created_at: string;
    deleted_at: string | null;
    kind: BackupKind;
    status: string;
    bytes: number;
    note: string | null;
  }>(
    `SELECT * FROM backup_snapshots WHERE deleted_at IS NULL ORDER BY created_at DESC, id DESC LIMIT ?`,
    [limit]
  );
  return rows.map((row) => ({
    id: row.id,
    filename: row.filename,
    uri: row.uri,
    recordCount: row.record_count,
    createdAt: row.created_at,
    deletedAt: row.deleted_at,
    kind: row.kind,
    status: row.status,
    bytes: row.bytes,
    note: row.note ?? ""
  }));
}

// ---------------------------------------------------------------------------
// Old in-app snapshots
// ---------------------------------------------------------------------------

/** Copies the old in-app snapshots into the backup folder, then removes the in-app copies. */
export async function moveLegacySnapshotsToFolder() {
  const db = await database();
  const dirUri = await getSettingInside(db, AUTO_BACKUP_SETTINGS.dirUri);
  if (!dirUri) throw new Error(t("Choose a backup folder first."));
  const rows = await db.getAllAsync<{ id: number; filename: string; uri: string; created_at: string }>(
    "SELECT id, filename, uri, created_at FROM backup_snapshots WHERE deleted_at IS NULL AND dir_uri IS NULL AND status = 'ok' ORDER BY created_at"
  );
  const directory = new Directory(dirUri);
  let moved = 0;
  for (const row of rows) {
    const source = new File(row.uri);
    if (!source.exists) {
      await db.runAsync("UPDATE backup_snapshots SET status = 'lost' WHERE id = ?", [row.id]);
      continue;
    }
    const text = await source.text();
    const target = directory.createFile(backupFileName(new Date(row.created_at)), "text/csv");
    target.write(text);
    if ((new File(target.uri).size ?? 0) !== utf8Length(text)) {
      target.delete();
      continue;
    }
    await db.runAsync("UPDATE backup_snapshots SET filename = ?, uri = ?, dir_uri = ?, kind = 'manual', bytes = ? WHERE id = ?", [
      target.name,
      target.uri,
      dirUri,
      utf8Length(text),
      row.id
    ]);
    source.delete();
    moved += 1;
  }
  await pruneOldBackups(db, dirUri);
  return moved;
}

// ---------------------------------------------------------------------------
// Restore
// ---------------------------------------------------------------------------

export type BackupFileEntry = { uri: string; name: string; recorded: boolean };

/** Backups found in the configured folder (by name), newest first. */
export async function listBackupFilesInFolder(): Promise<BackupFileEntry[]> {
  const db = await database();
  const dirUri = await getSettingInside(db, AUTO_BACKUP_SETTINGS.dirUri);
  if (!dirUri) return [];
  const directory = new Directory(dirUri);
  if (!directory.exists) return [];
  const recorded = new Set((await db.getAllAsync<{ uri: string }>("SELECT uri FROM backup_snapshots WHERE deleted_at IS NULL")).map((row) => row.uri));
  return directory
    .list()
    .filter((entry): entry is File => entry instanceof File && BACKUP_NAME_RE.test(entry.name))
    .map((file) => ({ uri: file.uri, name: file.name, recorded: recorded.has(file.uri) }))
    .sort((a, b) => b.name.localeCompare(a.name));
}

export type RestorePreview = {
  /** Native CSV version of the file, null when it is not one. */
  version: string | null;
  transactions: number;
  debts: number;
  counterparties: number;
  invalidRows: number;
};

export async function previewBackupText(text: string): Promise<RestorePreview> {
  const parsed = parseIOMoneyCsv(text);
  return {
    version: iomoneyCsvVersion(text),
    transactions: parsed.rows.length,
    debts: parsed.debts.length,
    counterparties: parsed.counterparties.length,
    invalidRows: parsed.invalidRows.length
  };
}

export async function readBackupFile(uri: string) {
  return new File(uri).text();
}

/**
 * Replaces all ledger data with a backup: first backs up what is there now
 * ("pre_restore"), then clears and imports in ONE transaction (any error rolls back,
 * leaving the current data untouched). Budgets, accounts, rules and settings stay.
 */
export async function restoreFromBackupText(text: string, options: { acceptInvalidRows?: boolean } = {}) {
  // Everything is parsed and checked before the database is touched.
  const version = iomoneyCsvVersion(text);
  const parsed = parseIOMoneyCsv(text);
  if (!version || (parsed.rows.length === 0 && parsed.debts.length === 0)) {
    throw new Error(parsed.invalidRows[0]?.reason ?? t("This file has no IOMoney data."));
  }
  if (parsed.invalidRows.length > 0 && !options.acceptInvalidRows) {
    throw new Error(t("{{count}} rows cannot be read. Confirm to restore without them.", { count: parsed.invalidRows.length }));
  }
  const safety = await runBackup("pre_restore", t("Before restore"));
  if (safety.status !== "ok") throw new Error(t("Could not back up the current data first ({{reason}}). Nothing was changed.", { reason: safety.message }));

  const db = await database();
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      DELETE FROM debt_payments;
      DELETE FROM debts;
      DELETE FROM counterparties;
      DELETE FROM transactions;
      DELETE FROM category_meta;
      DELETE FROM undo_items;
      DELETE FROM legacy_review_items;
    `);
    await importNativeCounterpartiesInside(db, parsed.counterparties);
    // Keyed by the person's uid. Codes that are not in the file (older backups) stay.
    await importPaymentQrInside(db, parsed.paymentQr, true);
    // Subscriptions and their settled renewals; those not in the file (older backups) stay.
    await importSubscriptionsInside(db, parsed.subscriptions, parsed.subscriptionPayments, true);
    await importSubscriptionSharingInside(db, parsed.subscriptionMembers, parsed.subscriptionShares, true);
    // Challenges in the file replace their copies here; unlocked rewards are only added, never removed.
    await importChallengesInside(db, parsed.challenges, parsed.rewards, true);
    // Accounts' kinds and cards (older backups have none: the accounts stay as they are).
    await importAccountDetailsInside(db, parsed.accountDetails);
    // A file from before 2.36 keeps my receiving accounts in a list of their own: moved onto the accounts
    // as on update (receivingMerge.ts), and shown in the same summary.
    const now = new Date().toISOString();
    await keepMergeSummaryInside(db, await mergeReceivingInside(db, parsed.myAccounts, now), now);
    await importNativeDebtsInside(db, parsed.debts);
    const result = await importNativeTransactionsInside(db, parsed.rows);
    await importNativeDebtPaymentsInside(db, parsed.debtPayments);
    for (const category of parsed.categoryMetadata) await upsertCategoryMetadataInside(db, category.name, category.icon, category.defaultReportGroup);
    if (result.invalidRows.length > 0 && result.inserted === 0) throw new Error(t("The backup could not be read. Nothing was changed."));
    // A file from before the debt rework: every debt comes in as "cash", so ask about each
    // one again, exactly as the migration does for old data.
    if (Number(version) < 5) {
      const now = new Date().toISOString();
      const debts = await db.getAllAsync<{ id: number }>("SELECT id FROM debts WHERE deleted_at IS NULL ORDER BY id");
      for (const debt of debts) {
        await db.runAsync(
          "INSERT INTO legacy_review_items (kind, payload, created_at, resolved_at, resolution) VALUES ('legacy_debt', ?, ?, NULL, NULL)",
          [JSON.stringify({ debtId: debt.id }), now]
        );
      }
    }
  });
  return { transactions: parsed.rows.length, debts: parsed.debts.length, invalidRows: parsed.invalidRows.length };
}

function utf8Length(text: string) {
  if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(text).length;
  let bytes = 0;
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return bytes;
}
