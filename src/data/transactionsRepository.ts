import { isLegacyDebtReportGroup, legacyDebtSignedAmount, normalizeReportGroup } from "../domain/reportGroup";
import { CsvTransaction, ImportResult, NativeCsvTransaction, PeriodFilter, ReportGroup, Transaction, TransactionFilter, TransactionInput, TransactionSort } from "../domain/types";
import { csvDateToKey, monthKeyFromDate } from "./csv";
import { database } from "./database";
import { deleteDebtPaymentsInside } from "./debtRepository";
import { captureTransactionCreateUndoInside, captureTransactionUndoInside } from "./maintenanceRepository";
import { applyTransactionFilter, DbTransaction, fromDb, periodCondition, SQL_DATE_KEY } from "./queryHelpers";
import { expandTransferIdsInside } from "./transferRepository";
import { categoryLabel } from "../domain/category";
import { NOTE_CANDIDATE_LIMIT, rankNoteSuggestions } from "../domain/noteSuggest";
import { RecentCategoryUse } from "../domain/recentCategories";
import { t } from "../i18n";

const ACCOUNT_DEFAULT = "Cash";
const TRANSACTION_ORDER = `${SQL_DATE_KEY} DESC, created_at DESC, id DESC`;
const NATIVE_TRANSACTION_ORDER = "substr(t.date, 7, 4) || '-' || substr(t.date, 4, 2) || '-' || substr(t.date, 1, 2) DESC, t.created_at DESC, t.id DESC";
/** Debt facts shown on a row: who the debt is with, its direction and kind (from the opening debt or the payment's debt). */
const DEBT_OF_ROW = (t: string) => `COALESCE(${t}.debt_id, (SELECT p.debt_id FROM debt_payments p WHERE p.id = ${t}.debt_payment_id))`;
const TRANSACTION_SELECT = `
  transactions.*,
  (SELECT d.uid FROM debts d WHERE d.id = transactions.debt_id) AS debt_uid,
  (SELECT p.uid FROM debt_payments p WHERE p.id = transactions.debt_payment_id) AS debt_payment_uid,
  (SELECT c.name FROM debts d JOIN counterparties c ON c.id = d.counterparty_id WHERE d.id = ${DEBT_OF_ROW("transactions")}) AS debt_counterparty_name,
  (SELECT d.note FROM debts d WHERE d.id = ${DEBT_OF_ROW("transactions")}) AS debt_note,
  (SELECT d.direction FROM debts d WHERE d.id = ${DEBT_OF_ROW("transactions")}) AS debt_direction,
  (SELECT d.kind FROM debts d WHERE d.id = ${DEBT_OF_ROW("transactions")}) AS debt_kind
`;
const TRANSACTION_SELECT_ALIAS = `
  t.*,
  d.uid AS debt_uid,
  p.uid AS debt_payment_uid
`;

export async function importTransactions(rows: CsvTransaction[]): Promise<ImportResult> {
  const db = await database();
  const invalidRows: ImportResult["invalidRows"] = [];
  let inserted = 0;
  let skippedDuplicates = 0;
  const now = new Date().toISOString();
  await db.execAsync("DROP INDEX IF EXISTS idx_transactions_dedupe");

  await db.withTransactionAsync(async () => {
    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      try {
        const existingDuplicate = await db.getFirstAsync<{ id: number }>(
          `SELECT id
           FROM transactions
           WHERE date = ?
             AND amount = ?
             AND note = ?
             AND category = ?
             AND account = ?
             AND debt_id IS NULL
           ORDER BY deleted_at IS NULL DESC, updated_at DESC, id DESC
           LIMIT 1`,
          [row.date, row.amount, row.note, row.category, row.account]
        );

        if (existingDuplicate) {
          await db.runAsync(
            `UPDATE transactions
             SET external_id = ?,
                 report_group = ?,
                 event = ?,
                 exclude_report = ?,
                 updated_at = ?,
                 deleted_at = NULL
             WHERE id = ?`,
            [
              row.externalId,
              normalizeReportGroup(row.amount, row.category),
              row.event,
              row.excludeReport ? 1 : 0,
              now,
              existingDuplicate.id
            ]
          );
          skippedDuplicates += 1;
          continue;
        }

        const result = await db.runAsync(
          `INSERT INTO transactions
            (uid, external_id, note, amount, category, report_group, debt_id, account, currency, date, event, exclude_report, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, NULL)`,
          [
            makeUid(),
            row.externalId,
            row.note,
            row.amount,
            row.category,
            normalizeReportGroup(row.amount, row.category),
            row.account,
            row.currency,
            row.date,
            row.event,
            row.excludeReport ? 1 : 0,
            now,
            now
          ]
        );
        if (result.changes > 0) inserted += 1;
        else skippedDuplicates += 1;
      } catch (error) {
        invalidRows.push({ row: i + 2, reason: error instanceof Error ? error.message : "insert failed" });
      }
    }
  });

  return { inserted, skippedDuplicates, invalidRows };
}

export async function listTransactions(filter: TransactionFilter, limit = 500): Promise<Transaction[]> {
  const db = await database();
  const where: string[] = ["deleted_at IS NULL"];
  const params: Array<string | number> = [];
  applyTransactionFilter(filter, where, params);

  const rows = await db.getAllAsync<DbTransaction>(
    `SELECT ${TRANSACTION_SELECT}
     FROM transactions
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY ${transactionOrder(filter.sort)}
     LIMIT ?`,
    [...params, limit]
  );
  return rows.map(fromDb).slice(0, limit);
}

export async function listTransactionsForPeriod(period: PeriodFilter, limit = 500): Promise<Transaction[]> {
  const db = await database();
  const periodWhere = periodCondition(period);
  const rows = await db.getAllAsync<DbTransaction>(
    `SELECT ${TRANSACTION_SELECT}
     FROM transactions
     WHERE deleted_at IS NULL ${periodWhere.where ? `AND ${periodWhere.where}` : ""}
     ORDER BY ${TRANSACTION_ORDER}
     LIMIT ?`,
    [...periodWhere.params, limit]
  );
  return rows.map(fromDb);
}

export async function getTransactionById(id: number): Promise<Transaction | null> {
  const db = await database();
  const row = await db.getFirstAsync<DbTransaction>(
    `SELECT ${TRANSACTION_SELECT}
     FROM transactions
     WHERE id = ? AND deleted_at IS NULL`,
    [id]
  );
  return row ? fromDb(row) : null;
}

export async function allTransactionsForExport(): Promise<Transaction[]> {
  const db = await database();
  const rows = await db.getAllAsync<DbTransaction>(
    `SELECT ${TRANSACTION_SELECT}
     FROM transactions
     WHERE deleted_at IS NULL
     ORDER BY ${TRANSACTION_ORDER}`
  );
  return rows.map(fromDb);
}

export async function allTransactionsForNativeExport(): Promise<Transaction[]> {
  const db = await database();
  const rows = await db.getAllAsync<DbTransaction>(
    `SELECT ${TRANSACTION_SELECT_ALIAS}
     FROM transactions t
     LEFT JOIN debts d ON d.id = t.debt_id
     LEFT JOIN debt_payments p ON p.id = t.debt_payment_id
     ORDER BY ${NATIVE_TRANSACTION_ORDER}`
  );
  return rows.map(fromDb);
}

export async function importNativeTransactions(rows: NativeCsvTransaction[]): Promise<ImportResult> {
  const db = await database();
  let result!: Awaited<Promise<ImportResult>>;
  await db.withTransactionAsync(async () => {
    result = await importNativeTransactionsInside(db, rows);
  });
  return result;
}

export async function importNativeTransactionsInside(db: Awaited<ReturnType<typeof database>>, rows: NativeCsvTransaction[]): Promise<ImportResult> {
  const invalidRows: ImportResult["invalidRows"] = [];
  let inserted = 0;
  let skippedDuplicates = 0;

  {
    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      try {
        const existing = await db.getFirstAsync<{ updated_at: string }>("SELECT updated_at FROM transactions WHERE uid = ?", [row.uid]);
        if (existing && existing.updated_at > row.updatedAt) {
          skippedDuplicates += 1;
          continue;
        }
        const result = await db.runAsync(
          `INSERT INTO transactions
            (uid, external_id, note, amount, category, report_group, debt_id, transfer_id, account, currency, date, event, exclude_report, important, amount_uncertain, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, (SELECT id FROM debts WHERE uid = ?), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(uid) DO UPDATE SET
             transfer_id = excluded.transfer_id,
             external_id = excluded.external_id,
             note = excluded.note,
             amount = excluded.amount,
             category = excluded.category,
             report_group = excluded.report_group,
             debt_id = excluded.debt_id,
             account = excluded.account,
             currency = excluded.currency,
             date = excluded.date,
             event = excluded.event,
             exclude_report = excluded.exclude_report,
             important = excluded.important,
             amount_uncertain = excluded.amount_uncertain,
             created_at = excluded.created_at,
             updated_at = excluded.updated_at,
             deleted_at = excluded.deleted_at`,
          [
            row.uid,
            row.externalId,
            row.note,
            isLegacyDebtReportGroup(row.reportGroup) ? legacyDebtSignedAmount(row.reportGroup, row.amount) : row.amount,
            row.category,
            normalizeReportGroup(row.amount, row.category, row.reportGroup),
            row.debtPaymentUid ? null : row.debtUid ?? null,
            row.transferId ?? null,
            row.account,
            row.currency,
            row.date,
            row.event,
            row.excludeReport ? 1 : 0,
            row.important ? 1 : 0,
            row.amountUncertain ? 1 : 0,
            row.createdAt,
            row.updatedAt,
            row.deletedAt
          ]
        );
        if (result.changes > 0) inserted += 1;
        else skippedDuplicates += 1;
      } catch (error) {
        invalidRows.push({ row: i + 2, reason: error instanceof Error ? error.message : "insert failed" });
      }
    }
  }

  return { inserted, skippedDuplicates, invalidRows };
}

export async function upsertTransaction(input: TransactionInput, id?: number) {
  const db = await database();
  const now = new Date().toISOString();
  const { amount, reportGroup } = await normalizeTransactionForSave(db, input, id);
  if (id) {
    const linkedPayment = await db.getFirstAsync<{ debt_payment_id: number | null; debt_id: number | null; transfer_id: string | null }>(
      "SELECT debt_payment_id, debt_id, transfer_id FROM transactions WHERE id = ?",
      [id]
    );
    // Editing one leg alone would unbalance the pair; transfers are edited as a whole.
    if (linkedPayment?.transfer_id) throw new Error(t("This row is part of a transfer. Edit it from the transfer form."));
    // Debt rows follow their debt or payment; they change from the Debts page.
    if (linkedPayment?.debt_payment_id) throw new Error(t("This row is a debt payment. Edit the payment from Debts."));
    if (linkedPayment?.debt_id) throw new Error(t("This row opened a debt. Edit the debt from Debts."));
    await captureTransactionUndoInside(db, "update", id, t("Edited {{name}}", { name: input.note || t("transaction") }));
    await db.runAsync(
      `UPDATE transactions
       SET external_id = ?, note = ?, amount = ?, category = ?, account = ?, currency = ?,
           report_group = ?, debt_id = ?, date = ?, event = ?, exclude_report = ?, important = ?, amount_uncertain = ?, updated_at = ?, deleted_at = NULL
       WHERE id = ?`,
      [
        input.externalId,
        input.note,
        amount,
        input.category,
        input.account,
        input.currency,
        reportGroup,
        input.debtId ?? null,
        input.date,
        input.event,
        input.excludeReport ? 1 : 0,
        input.important ? 1 : 0,
        input.amountUncertain ? 1 : 0,
        now,
        id
      ]
    );
    return id;
  } else {
    const result = await db.runAsync(
      `INSERT INTO transactions
        (uid, external_id, note, amount, category, report_group, debt_id, account, currency, date, event, exclude_report, important, amount_uncertain, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
      [
        input.uid ?? makeUid(),
        input.externalId,
        input.note,
        amount,
        input.category,
        reportGroup,
        input.debtId ?? null,
        input.account,
        input.currency,
        input.date,
        input.event,
        input.excludeReport ? 1 : 0,
        input.important ? 1 : 0,
        input.amountUncertain ? 1 : 0,
        now,
        now
      ]
    );
    if (result.lastInsertRowId) await captureTransactionCreateUndoInside(db, [result.lastInsertRowId], t("Added {{name}}", { name: input.note || t("transaction") }));
    return result.lastInsertRowId ? Number(result.lastInsertRowId) : null;
  }
}

async function normalizeTransactionForSave(
  _db: Awaited<ReturnType<typeof database>>,
  input: TransactionInput,
  _id?: number
): Promise<{ amount: number; reportGroup: ReportGroup }> {
  // Rows saved from the editor are never debt rows (those are written by the debt code).
  const reportGroup = normalizeReportGroup(input.amount, input.category, input.reportGroup === "debt" ? null : input.reportGroup);
  return { amount: input.amount, reportGroup };
}

export async function createTransactions(inputs: TransactionInput[]) {
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const createdIds: number[] = [];
    for (const input of inputs) {
      const result = await db.runAsync(
        `INSERT OR IGNORE INTO transactions
         (uid, external_id, note, amount, category, report_group, debt_id, account, currency, date, event, exclude_report, important, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [
          input.uid ?? makeUid(),
          input.externalId,
          input.note,
          input.amount,
          input.category,
          normalizeReportGroup(input.amount, input.category, input.reportGroup),
          input.debtId ?? null,
          input.account,
          input.currency,
          input.date,
          input.event,
          input.excludeReport ? 1 : 0,
          input.important ? 1 : 0,
          now,
          now
        ]
      );
      if (result.changes > 0 && result.lastInsertRowId) createdIds.push(result.lastInsertRowId);
    }
    await captureTransactionCreateUndoInside(db, createdIds, createdIds.length > 1 ? t("Added {{count}} recurring transactions", { count: createdIds.length }) : t("Added transaction"));
  });
}

export async function moveTransactionsToCategory(ids: number[], category: string) {
  if (ids.length === 0) return;
  const db = await database();
  const now = new Date().toISOString();
  const incomeReportGroup = normalizeReportGroup(1, category);
  await db.withTransactionAsync(async () => {
    for (const id of ids) {
      await captureTransactionUndoInside(db, "update", id, t("Moved transaction to {{category}}", { category: categoryLabel(category) }));
      await db.runAsync(
        "UPDATE transactions SET category = ?, report_group = CASE WHEN amount < 0 THEN 'expense' ELSE ? END, updated_at = ? WHERE id = ? AND debt_id IS NULL AND debt_payment_id IS NULL AND transfer_id IS NULL",
        [category, incomeReportGroup, now, id]
      );
    }
  });
}

export async function markTransactionsImportant(ids: number[], important: boolean) {
  if (ids.length === 0) return;
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    for (const id of ids) {
      await captureTransactionUndoInside(db, "update", id, important ? t("Marked important") : t("Removed important"));
      await db.runAsync("UPDATE transactions SET important = ?, updated_at = ? WHERE id = ?", [important ? 1 : 0, now, id]);
    }
  });
}

export async function deleteTransactions(requestedIds: number[]) {
  if (requestedIds.length === 0) return;
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    // Deleting one leg of a transfer deletes both.
    const ids = await expandTransferIdsInside(db, requestedIds);
    const linked = await db.getAllAsync<{ id: number; debt_id: number | null; debt_payment_id: number | null }>(
      `SELECT id, debt_id, debt_payment_id FROM transactions WHERE id IN (${ids.map(() => "?").join(", ")})`,
      ids
    );
    if (linked.some((row) => row.debt_id !== null)) {
      throw new Error(t("A selected row opened a debt. Delete that debt from Debts instead."));
    }
    // A debt payment's row goes together with the payment (Undo restores both).
    const paymentIds = linked.map((row) => row.debt_payment_id).filter((id): id is number => id !== null);
    await deleteDebtPaymentsInside(db, paymentIds, now);
    for (const id of ids) {
      if (linked.find((row) => row.id === id)?.debt_payment_id) continue;
      await captureTransactionUndoInside(db, "delete", id, t("Deleted transaction"));
      await db.runAsync("UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, id]);
    }
  });
}

export async function deleteTransaction(id: number) {
  await deleteTransactions([id]);
}

export async function clearTransactions() {
  const db = await database();
  await db.runAsync("DELETE FROM transactions");
}

export async function listCategories(): Promise<string[]> {
  const db = await database();
  const rows = await db.getAllAsync<{ category: string }>(
    `SELECT name AS category FROM category_meta
     UNION
     SELECT DISTINCT category FROM transactions WHERE deleted_at IS NULL
     ORDER BY category COLLATE NOCASE`
  );
  return rows.map((row) => row.category);
}

/**
 * Each category's latest use per side (expense / income), newest first: when a row with it was last
 * added or changed, not the row's date. Transfers are left out. One grouped read, for the "Recent"
 * section of a category picker (recentCategoryChoices picks from it).
 */
export async function listRecentCategoryUses(limit = 40): Promise<RecentCategoryUse[]> {
  const db = await database();
  const rows = await db.getAllAsync<{ category: string; side: string; used_at: string }>(
    `SELECT category, CASE WHEN amount < 0 THEN 'expense' ELSE 'income' END AS side, MAX(updated_at) AS used_at, MAX(id) AS latest_id
     FROM transactions
     WHERE deleted_at IS NULL AND transfer_id IS NULL AND TRIM(category) <> ''
     GROUP BY category, side
     ORDER BY used_at DESC, latest_id DESC
     LIMIT ?`,
    [limit]
  );
  return rows.map((row) => ({ category: row.category, side: row.side === "expense" ? "expense" : "income", usedAt: row.used_at }));
}

/**
 * Notes to suggest while typing: the most recent distinct notes (any that contain the text as typed
 * come first, so older ones are not lost), ranked by `rankNoteSuggestions`.
 */
export async function listNoteSuggestions(query: string): Promise<string[]> {
  const db = await database();
  const trimmed = query.trim();
  if (!trimmed) return [];
  const rows = await db.getAllAsync<{ note: string; latest_id: number }>(
    `SELECT note, MAX(id) AS latest_id
     FROM transactions
     WHERE deleted_at IS NULL AND note <> ''
     GROUP BY note
     ORDER BY note LIKE ? DESC, latest_id DESC
     LIMIT ?`,
    [`%${trimmed}%`, NOTE_CANDIDATE_LIMIT]
  );
  rows.sort((a, b) => b.latest_id - a.latest_id);
  return rankNoteSuggestions(trimmed, rows.map((row) => row.note));
}

export async function listMonths(): Promise<string[]> {
  const db = await database();
  const rows = await db.getAllAsync<{ month: string }>(
    `SELECT DISTINCT substr(date, 7, 4) || '-' || substr(date, 4, 2) AS month
     FROM transactions
     WHERE deleted_at IS NULL
     ORDER BY month DESC`
  );
  return rows.map((row) => row.month);
}

function makeUid() {
  return `tx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function makeBlankTransaction(date: string): TransactionInput {
  return {
    externalId: null,
    note: "",
    amount: -0,
    // No preset: the editor shows "Choose category" (the app passes the default chosen in Settings).
    category: "",
    reportGroup: "expense",
    debtId: null,
    account: ACCOUNT_DEFAULT,
    currency: "VND",
    date,
    event: "",
    excludeReport: false,
    important: false
  };
}

export function todayCsvDate() {
  const today = new Date();
  return `${String(today.getDate()).padStart(2, "0")}/${String(today.getMonth() + 1).padStart(2, "0")}/${today.getFullYear()}`;
}

export function transactionKey(tx: Transaction | CsvTransaction) {
  return `${tx.date}|${tx.amount}|${tx.note}|${tx.category}|${tx.account}`;
}

export function sortByDateDesc<T extends { date: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => csvDateToKey(b.date).localeCompare(csvDateToKey(a.date)));
}

export function monthOf(tx: Transaction) {
  return monthKeyFromDate(tx.date);
}

function transactionOrder(sort: TransactionSort) {
  if (sort === "createdDesc") return "created_at DESC, id DESC";
  if (sort === "updatedDesc") return "updated_at DESC, id DESC";
  if (sort === "amountDesc") return "ABS(amount) DESC, created_at DESC, id DESC";
  if (sort === "amountAsc") return "ABS(amount) ASC, created_at DESC, id DESC";
  return TRANSACTION_ORDER;
}
