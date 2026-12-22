import { Directory, File, Paths } from "expo-file-system";
import type { SQLiteDatabase } from "expo-sqlite";
import { isLegacyDebtReportGroup, legacyDebtSignedAmount, normalizeReportGroup } from "../domain/reportGroup";
import { Counterparty, Debt, DebtPayment, Transaction } from "../domain/types";
import { listCategoryMetadata } from "./categoryRepository";
import { toIOMoneyCsv } from "./csv";
import { allCounterpartiesForExport, allDebtPaymentsForExport, allDebtsForExport } from "./debtRepository";
import { allMyAccountsForExport } from "./myAccountsRepository";
import { allAccountDetailsForExport } from "./accountRepository";
import { allShareDebtsForExport, allSubscriptionMembersForExport, allSubscriptionPaymentsForExport, allSubscriptionsForExport } from "./subscriptionRepository";
import { allPaymentQrForExport } from "./paymentQrRepository";
import { allChallengesForExport, allRewardsForExport } from "./challengeRepository";
import { allTransactionsForNativeExport } from "./transactionsRepository";
import { t } from "../i18n";

/** Everything in the database as one IOMoney native CSV (deleted rows included). */
export async function buildNativeCsv() {
  const [rows, categoryMetadata, counterparties, debts, debtPayments, paymentQr, myAccounts, subscriptions, subscriptionPayments, members, shares, accountDetails, challenges, rewards] = await Promise.all([
    allTransactionsForNativeExport(),
    listCategoryMetadata(),
    allCounterpartiesForExport(),
    allDebtsForExport(),
    allDebtPaymentsForExport(),
    allPaymentQrForExport(),
    allMyAccountsForExport(),
    allSubscriptionsForExport(),
    allSubscriptionPaymentsForExport(),
    allSubscriptionMembersForExport(),
    allShareDebtsForExport(),
    allAccountDetailsForExport(),
    allChallengesForExport(),
    allRewardsForExport()
  ]);
  return { csv: toIOMoneyCsv(rows, categoryMetadata, counterparties, debts, debtPayments, paymentQr, myAccounts, { subscriptions, payments: subscriptionPayments, members, shares }, accountDetails, { challenges, rewards }), recordCount: rows.length };
}

const MIGRATION_BACKUP_DIR = "migration-backups";

/**
 * Before a data migration: a full native CSV (importable by this version) plus a raw copy
 * of the SQLite file (exact, lossless). Throws when the CSV cannot be written, so the
 * caller refuses to migrate.
 */
export async function writePreMigrationBackup(db: SQLiteDatabase, fromVersion: number, toVersion: number) {
  return writeSafetyBackup(db, `iomoney-before-v${fromVersion}-to-v${toVersion}`);
}

/** The same backup before any other one-time change to the user's data; `name` starts the file names. */
export async function writeSafetyBackup(db: SQLiteDatabase, name: string) {
  const dir = new Directory(Paths.document, MIGRATION_BACKUP_DIR);
  if (!dir.exists) dir.create({ intermediates: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const base = `${name}-${stamp}`;

  const { csv, recordCount } = (await isCurrentDebtSchema(db)) ? await buildNativeCsv() : await buildCsvFromOldSchema(db);
  const file = new File(dir, `${base}.csv`);
  file.write(csv);
  if (!file.exists || file.size === 0) throw new Error(t("Pre-migration backup could not be written."));

  // Raw database copy: best effort on top of the CSV (the CSV alone is enough to restore).
  try {
    await db.execAsync("PRAGMA wal_checkpoint(TRUNCATE)");
    const databasePath = (db as unknown as { databasePath?: string }).databasePath;
    if (databasePath) new File(databasePath.startsWith("file:") ? databasePath : `file://${databasePath}`).copy(new File(dir, `${base}.db`));
  } catch {
    // Not fatal: the CSV backup above already holds every row.
  }
  return { uri: file.uri, filename: file.name, recordCount };
}

async function isCurrentDebtSchema(db: SQLiteDatabase) {
  const columns = await db.getAllAsync<{ name: string }>("PRAGMA table_info(debts)");
  return columns.some((column) => column.name === "kind");
}

type OldTx = {
  id: number;
  uid: string;
  external_id: string | null;
  note: string;
  amount: number;
  category: string;
  report_group: string | null;
  debt_id: number | null;
  debt_payment_id: number | null;
  transfer_id: string | null;
  account: string;
  currency: string;
  date: string;
  event: string;
  exclude_report: number;
  important: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  debt_uid: string | null;
  payment_uid: string | null;
};

/**
 * Reads a database still in the pre-rework debt layout and writes it in today's CSV
 * format, mapped the same way the migration maps it (lent -> they_owe_me, every old
 * debt is "cash", payments without a ledger row are "legacy").
 */
async function buildCsvFromOldSchema(db: SQLiteDatabase) {
  const [txRows, categoryMetadata, counterpartyRows, debtRows, paymentRows] = await Promise.all([
    db.getAllAsync<OldTx>(
      `SELECT t.*,
         d.uid AS debt_uid,
         (SELECT p.uid FROM debt_payments p WHERE p.transaction_id = t.id) AS payment_uid
       FROM transactions t
       LEFT JOIN debts d ON d.id = t.debt_id
       ORDER BY t.id`
    ),
    listCategoryMetadata(),
    db.getAllAsync<Record<string, unknown>>("SELECT * FROM counterparties ORDER BY id"),
    db.getAllAsync<Record<string, unknown>>(
      `SELECT d.*, c.uid AS counterparty_uid,
         (SELECT t.account FROM transactions t
          WHERE t.debt_id = d.id AND t.report_group IN ('loan_out', 'borrowed')
          ORDER BY t.deleted_at IS NULL DESC, t.id LIMIT 1) AS origin_account
       FROM debts d JOIN counterparties c ON c.id = d.counterparty_id ORDER BY d.id`
    ),
    db.getAllAsync<Record<string, unknown>>(
      `SELECT p.*, d.uid AS debt_uid, t.uid AS transaction_uid
       FROM debt_payments p JOIN debts d ON d.id = p.debt_id
       LEFT JOIN transactions t ON t.id = p.transaction_id
       ORDER BY p.id`
    )
  ]);

  const transactions: Transaction[] = txRows.map((row) => {
    const legacyDebt = isLegacyDebtReportGroup(row.report_group);
    const isPayment = Boolean(row.payment_uid);
    return {
      id: row.id,
      uid: row.uid,
      externalId: row.external_id,
      note: row.note,
      amount: legacyDebt ? legacyDebtSignedAmount(row.report_group ?? "", row.amount) : row.amount,
      category: row.category,
      reportGroup: normalizeReportGroup(row.amount, row.category, row.report_group),
      debtId: isPayment ? null : row.debt_id,
      debtUid: isPayment ? null : row.debt_uid,
      debtPaymentUid: row.payment_uid,
      transferId: row.transfer_id ?? null,
      account: row.account,
      currency: row.currency,
      date: row.date,
      event: row.event,
      excludeReport: row.exclude_report === 1,
      important: row.important === 1,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at
    };
  });
  const counterparties = counterpartyRows.map(
    (row) =>
      ({
        id: Number(row.id),
        uid: String(row.uid),
        name: String(row.name),
        type: row.type === "organization" ? "organization" : "person",
        phone: String(row.phone ?? ""),
        email: "",
        note: String(row.note ?? ""),
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at),
        deletedAt: (row.deleted_at as string | null) ?? null
      }) satisfies Counterparty
  );
  const debts = debtRows.map(
    (row) =>
      ({
        id: Number(row.id),
        uid: String(row.uid),
        counterpartyId: Number(row.counterparty_id),
        counterpartyUid: String(row.counterparty_uid),
        direction: row.direction === "lent" ? "they_owe_me" : "i_owe_them",
        kind: "cash",
        principal: Number(row.principal_amount),
        category: null,
        account: String(row.origin_account ?? "Cash"),
        date: String(row.start_date),
        dueDate: String(row.due_date ?? ""),
        note: String(row.note ?? ""),
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at),
        deletedAt: (row.deleted_at as string | null) ?? null
      }) satisfies Debt
  );
  const debtPayments = paymentRows.map(
    (row) =>
      ({
        id: Number(row.id),
        uid: String(row.uid),
        debtId: Number(row.debt_id),
        debtUid: String(row.debt_uid),
        amount: Math.abs(Number(row.amount)),
        date: String(row.date),
        note: String(row.note ?? ""),
        account: String(row.account ?? "Cash"),
        legacy: !(Number(row.record_cash_flow) === 1 && row.transaction_uid),
        transactionId: null,
        transactionUid: (row.transaction_uid as string | null) ?? null,
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at),
        deletedAt: (row.deleted_at as string | null) ?? null
      }) satisfies DebtPayment
  );
  return { csv: toIOMoneyCsv(transactions, categoryMetadata, counterparties, debts, debtPayments), recordCount: transactions.length };
}
