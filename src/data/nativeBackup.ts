import { Directory, File, Paths } from "expo-file-system";
import { listCategoryMetadata } from "./categoryRepository";
import { toIOMoneyCsv } from "./csv";
import { allCounterpartiesForExport, allDebtPaymentsForExport, allDebtsForExport } from "./debtRepository";
import { allTransactionsForNativeExport } from "./transactionsRepository";

/** Everything in the database as one IOMoney native CSV (deleted rows included). */
export async function buildNativeCsv() {
  const [rows, categoryMetadata, counterparties, debts, debtPayments] = await Promise.all([
    allTransactionsForNativeExport(),
    listCategoryMetadata(),
    allCounterpartiesForExport(),
    allDebtsForExport(),
    allDebtPaymentsForExport()
  ]);
  return { csv: toIOMoneyCsv(rows, categoryMetadata, counterparties, debts, debtPayments), recordCount: rows.length };
}

const MIGRATION_BACKUP_DIR = "migration-backups";

/**
 * Writes a full native CSV into the app's documents before a data migration runs.
 * Throws when the file cannot be written, so the caller can refuse to migrate.
 */
export async function writePreMigrationBackup(fromVersion: number, toVersion: number) {
  const { csv, recordCount } = await buildNativeCsv();
  const dir = new Directory(Paths.document, MIGRATION_BACKUP_DIR);
  if (!dir.exists) dir.create({ intermediates: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const file = new File(dir, `iomoney-before-v${fromVersion}-to-v${toVersion}-${stamp}.csv`);
  file.write(csv);
  if (!file.exists || file.size === 0) throw new Error("Pre-migration backup could not be written.");
  return { uri: file.uri, filename: file.name, recordCount };
}
