import { DebtSummary, Transaction } from "../domain/types";
import { database } from "./database";
import { convertDebtToDeferred, getDebtSummary } from "./debtRepository";
import { captureTransactionUndoInside } from "./maintenanceRepository";
import { DbTransaction, fromDb } from "./queryHelpers";
import { makeTransferId } from "./transferRepository";
import { t } from "../i18n";

/**
 * "Review old data": things in data saved by older versions that the app will not
 * fix on its own because it cannot know what the user meant. Each one waits here until
 * the user decides.
 */

export type RecurringDuplicateReview = {
  itemId: number;
  rows: Transaction[];
  suggestedTrashId: number;
};

export type TransferSuggestion = {
  out: Transaction;
  into: Transaction;
};

export type ForeignCurrencyGroup = {
  currency: string;
  count: number;
  total: number;
};

export type LegacyDebtReview = {
  itemId: number;
  debt: DebtSummary;
};

export type LegacyReviewState = {
  /** Old debts: "did money really change hands when it was made?" */
  legacyDebts: LegacyDebtReview[];
  recurringDuplicates: RecurringDuplicateReview[];
  transferSuggestions: TransferSuggestion[];
  /** Rows still marked "transfer" with no matching other leg. */
  unpairedTransfers: Transaction[];
  foreignCurrencies: ForeignCurrencyGroup[];
  total: number;
};

const DISMISSED_TRANSFER_SETTING = "transfer_review_dismissed_uids";
const TRANSFER_LOOKING = `(
  report_group = 'transfer'
  OR lower(category) LIKE '%transfer%'
  OR lower(category) LIKE '%chuyen%'
  OR lower(category) LIKE '%chuyển%'
  OR lower(note) LIKE '%transfer%'
  OR lower(note) LIKE '%chuyen%'
  OR lower(note) LIKE '%chuyển%'
)`;
const PLAIN_ROW = `deleted_at IS NULL
  AND transfer_id IS NULL
  AND debt_id IS NULL
  AND debt_payment_id IS NULL
  AND amount <> 0
  AND report_group IN ('income', 'gift', 'refund', 'transfer', 'expense')`;
const DATE_KEY = (table: string) =>
  `substr(${table}.date, 7, 4) || '-' || substr(${table}.date, 4, 2) || '-' || substr(${table}.date, 1, 2)`;

export async function getLegacyReviewState(): Promise<LegacyReviewState> {
  const [legacyDebts, recurringDuplicates, transfers, foreignCurrencies] = await Promise.all([
    listLegacyDebtReviews(),
    listRecurringDuplicateReviews(),
    listTransferReview(),
    listForeignCurrencies()
  ]);
  return {
    legacyDebts,
    recurringDuplicates,
    transferSuggestions: transfers.suggestions,
    unpairedTransfers: transfers.unpaired,
    foreignCurrencies,
    total:
      legacyDebts.length +
      recurringDuplicates.length + transfers.suggestions.length + transfers.unpaired.length + foreignCurrencies.length
  };
}

// ---------- Old debts ----------

async function listLegacyDebtReviews(): Promise<LegacyDebtReview[]> {
  const db = await database();
  const items = await db.getAllAsync<{ id: number; payload: string }>(
    "SELECT id, payload FROM legacy_review_items WHERE kind = 'legacy_debt' AND resolved_at IS NULL ORDER BY id"
  );
  const reviews: LegacyDebtReview[] = [];
  for (const item of items) {
    const { debtId } = JSON.parse(item.payload) as { debtId: number };
    const debt = await getDebtSummary(debtId);
    if (!debt || debt.deletedAt) {
      await db.runAsync("UPDATE legacy_review_items SET resolved_at = ?, resolution = 'gone' WHERE id = ?", [new Date().toISOString(), item.id]);
      continue;
    }
    reviews.push({ itemId: item.id, debt });
  }
  return reviews;
}

/**
 * Answers "did money really change hands when this debt was made?".
 * - "cash" (yes): the debt stays as it is.
 * - "deferred" (no, pay later): with a category, the debt is converted (its opening row to
 *   Trash, payment rows become real expense / income in that category).
 */
export async function resolveLegacyDebt(itemId: number, answer: "cash" | "deferred", category?: string) {
  const db = await database();
  const item = await db.getFirstAsync<{ payload: string }>("SELECT payload FROM legacy_review_items WHERE id = ? AND resolved_at IS NULL", [itemId]);
  if (!item) throw new Error(t("This item was already answered."));
  const { debtId } = JSON.parse(item.payload) as { debtId: number };
  if (answer === "deferred") {
    const debt = await getDebtSummary(debtId);
    if (!debt) throw new Error(t("Debt not found."));
    if (category?.trim()) await convertDebtToDeferred(debtId, category);
    else if (debt.kind !== "deferred") throw new Error(t("Choose a category for the payments."));
  }
  await db.runAsync("UPDATE legacy_review_items SET resolved_at = ?, resolution = ? WHERE id = ?", [new Date().toISOString(), answer, itemId]);
}

// ---------- Recurring duplicates the migration could not settle ----------

async function listRecurringDuplicateReviews(): Promise<RecurringDuplicateReview[]> {
  const db = await database();
  const items = await db.getAllAsync<{ id: number; payload: string }>(
    "SELECT id, payload FROM legacy_review_items WHERE kind = 'recurring_duplicate' AND resolved_at IS NULL ORDER BY id"
  );
  const reviews: RecurringDuplicateReview[] = [];
  for (const item of items) {
    const payload = JSON.parse(item.payload) as { keepIds: number[]; suggestedTrashId: number };
    const rows = await db.getAllAsync<DbTransaction>(
      `SELECT * FROM transactions WHERE id IN (${payload.keepIds.map(() => "?").join(", ")}) AND deleted_at IS NULL`,
      payload.keepIds
    );
    // Already settled by hand (one copy deleted elsewhere): nothing left to ask.
    if (rows.length < 2) {
      await db.runAsync("UPDATE legacy_review_items SET resolved_at = ?, resolution = 'gone' WHERE id = ?", [new Date().toISOString(), item.id]);
      continue;
    }
    reviews.push({ itemId: item.id, rows: rows.map(fromDb), suggestedTrashId: payload.suggestedTrashId });
  }
  return reviews;
}

/** Moves `trashId` to Trash (or keeps both when null) and closes the review item. */
export async function resolveRecurringDuplicate(itemId: number, trashId: number | null) {
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const item = await db.getFirstAsync<{ payload: string }>("SELECT payload FROM legacy_review_items WHERE id = ?", [itemId]);
    if (!item) throw new Error(t("Review item not found."));
    const payload = JSON.parse(item.payload) as { ruleId: number; keepIds: number[] };
    if (trashId !== null) {
      if (!payload.keepIds.includes(trashId)) throw new Error(t("That row is not part of this review."));
      await captureTransactionUndoInside(db, "delete", trashId, t("Removed recurring duplicate"));
      await db.runAsync("UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, trashId]);
    }
    const kept = payload.keepIds.filter((id) => id !== trashId);
    // Kept rows belong to the rule, so it never adds their dates again.
    for (const id of kept) await db.runAsync("UPDATE transactions SET recurring_rule_id = ? WHERE id = ?", [payload.ruleId, id]);
    await db.runAsync("UPDATE legacy_review_items SET resolved_at = ?, resolution = ? WHERE id = ?", [
      now,
      trashId === null ? "kept_both" : `trashed:${trashId}`,
      itemId
    ]);
  });
}

// ---------- Transfers saved as income / expense ----------

async function dismissedTransferUids(db: Awaited<ReturnType<typeof database>>) {
  const row = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = ?", [DISMISSED_TRANSFER_SETTING]);
  try {
    return new Set<string>(row ? (JSON.parse(row.value) as string[]) : []);
  } catch {
    return new Set<string>();
  }
}

/**
 * Suggests pairs that look like one transfer saved as two rows: same amount, opposite
 * signs, different accounts, at most 1 day apart, and at least one side looks like a
 * transfer (report group "transfer", or "transfer"/"chuyển" in its category or note).
 */
async function listTransferReview() {
  const db = await database();
  const dismissed = await dismissedTransferUids(db);
  const seeds = (
    await db.getAllAsync<DbTransaction>(
      `SELECT * FROM transactions WHERE ${PLAIN_ROW} AND ${TRANSFER_LOOKING} ORDER BY ${DATE_KEY("transactions")} DESC, id DESC LIMIT 300`
    )
  ).filter((row) => !dismissed.has(row.uid));

  const used = new Set<number>();
  const suggestions: TransferSuggestion[] = [];
  const unpaired: Transaction[] = [];
  for (const seed of seeds) {
    if (used.has(seed.id)) continue;
    const partners = (
      await db.getAllAsync<DbTransaction & { day_gap: number }>(
        `SELECT other.*, ABS(julianday(${DATE_KEY("other")}) - julianday(?)) AS day_gap
         FROM transactions other
         WHERE ${PLAIN_ROW.replace(/\b(deleted_at|transfer_id|debt_id|debt_payment_id|amount|report_group)\b/g, "other.$1")}
           AND other.id <> ?
           AND ABS(other.amount) = ABS(?)
           AND ((other.amount < 0) <> (? < 0))
           AND other.account <> ?
           AND ABS(julianday(${DATE_KEY("other")}) - julianday(?)) <= 1
         ORDER BY day_gap ASC, other.id ASC`,
        [
          dateKey(seed.date),
          seed.id,
          seed.amount,
          seed.amount,
          seed.account,
          dateKey(seed.date)
        ]
      )
    ).filter((row) => !used.has(row.id) && !dismissed.has(row.uid));
    const partner = partners[0];
    if (partner) {
      used.add(seed.id);
      used.add(partner.id);
      const [out, into] = seed.amount < 0 ? [seed, partner] : [partner, seed];
      suggestions.push({ out: fromDb(out), into: fromDb(into) });
    } else if (seed.report_group === "transfer") {
      unpaired.push(fromDb(seed));
    }
  }
  return { suggestions, unpaired };
}

/** Makes two rows one transfer: neither counts as income or expense any more. */
export async function pairAsTransfer(outId: number, intoId: number) {
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const rows = await db.getAllAsync<{ id: number; amount: number; account: string; transfer_id: string | null }>(
      "SELECT id, amount, account, transfer_id FROM transactions WHERE id IN (?, ?) AND deleted_at IS NULL",
      [outId, intoId]
    );
    const out = rows.find((row) => row.id === outId);
    const into = rows.find((row) => row.id === intoId);
    if (!out || !into) throw new Error(t("One of these rows no longer exists."));
    if (out.transfer_id || into.transfer_id) throw new Error(t("One of these rows is already part of a transfer."));
    if (Math.abs(out.amount) !== Math.abs(into.amount) || out.amount >= 0 || into.amount <= 0) {
      throw new Error(t("A transfer needs one money-out row and one money-in row of the same amount."));
    }
    const transferId = makeTransferId();
    for (const id of [outId, intoId]) {
      await captureTransactionUndoInside(db, "update", id, t("Paired as transfer"));
      await db.runAsync("UPDATE transactions SET report_group = 'transfer', transfer_id = ?, updated_at = ? WHERE id = ?", [transferId, now, id]);
    }
  });
}

/**
 * Keeps rows as ordinary income / expense: a row still marked "transfer" becomes income
 * (money in) or expense (money out), and none of them is suggested again.
 */
export async function keepAsIncomeOrExpense(ids: number[]) {
  if (ids.length === 0) return;
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const rows = await db.getAllAsync<{ id: number; uid: string; amount: number; report_group: string }>(
      `SELECT id, uid, amount, report_group FROM transactions WHERE id IN (${ids.map(() => "?").join(", ")})`,
      ids
    );
    for (const row of rows) {
      if (row.report_group !== "transfer") continue;
      await captureTransactionUndoInside(db, "update", row.id, t("Kept as income / expense"));
      await db.runAsync("UPDATE transactions SET report_group = ?, updated_at = ? WHERE id = ?", [
        row.amount < 0 ? "expense" : "income",
        now,
        row.id
      ]);
    }
    const dismissed = await dismissedTransferUids(db);
    rows.forEach((row) => dismissed.add(row.uid));
    await db.runAsync(
      `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      [DISMISSED_TRANSFER_SETTING, JSON.stringify(Array.from(dismissed)), now]
    );
  });
}

// ---------- Currencies other than VND ----------

/** The app is VND only. Rows in another currency (and still counted in reports) are listed here. */
async function listForeignCurrencies(): Promise<ForeignCurrencyGroup[]> {
  const db = await database();
  return db.getAllAsync<ForeignCurrencyGroup>(
    `SELECT upper(trim(currency)) AS currency, COUNT(*) AS count, SUM(amount) AS total
     FROM transactions
     WHERE deleted_at IS NULL
       AND exclude_report = 0
       AND upper(trim(currency)) <> 'VND'
     GROUP BY upper(trim(currency))
     ORDER BY count DESC`
  );
}

/**
 * Converts every row of `currency` to VND at `rate` (VND per 1 unit). The original amount
 * and currency are added to the note so nothing is lost.
 */
export async function convertCurrencyToVnd(currency: string, rate: number) {
  if (!Number.isFinite(rate) || rate <= 0) throw new Error(t("Rate must be more than zero."));
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const rows = await db.getAllAsync<{ id: number; amount: number; note: string; currency: string }>(
      "SELECT id, amount, note, currency FROM transactions WHERE deleted_at IS NULL AND upper(trim(currency)) = ?",
      [currency.toUpperCase()]
    );
    for (const row of rows) {
      await captureTransactionUndoInside(db, "update", row.id, t("Converted {{currency}} to VND", { currency: row.currency }));
      const original = `[orig ${row.amount} ${row.currency.trim()} @ ${rate}]`;
      await db.runAsync("UPDATE transactions SET amount = ?, currency = 'VND', note = ?, updated_at = ? WHERE id = ?", [
        Math.round(row.amount * rate),
        row.note.trim() ? `${row.note.trim()} ${original}` : original,
        now,
        row.id
      ]);
    }
  });
}

/** Leaves the rows as they are but takes them out of reports. */
export async function excludeCurrencyFromReports(currency: string) {
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const rows = await db.getAllAsync<{ id: number }>(
      "SELECT id FROM transactions WHERE deleted_at IS NULL AND exclude_report = 0 AND upper(trim(currency)) = ?",
      [currency.toUpperCase()]
    );
    for (const row of rows) {
      await captureTransactionUndoInside(db, "update", row.id, t("Excluded {{currency}} from reports", { currency }));
      await db.runAsync("UPDATE transactions SET exclude_report = 1, updated_at = ? WHERE id = ?", [now, row.id]);
    }
  });
}

// ---------- Rows excluded from reports ----------

export async function getExcludedReportSummary() {
  const db = await database();
  const row = await db.getFirstAsync<{ count: number; total: number | null }>(
    "SELECT COUNT(*) AS count, SUM(ABS(amount)) AS total FROM transactions WHERE deleted_at IS NULL AND exclude_report = 1"
  );
  return { count: row?.count ?? 0, total: row?.total ?? 0 };
}

function dateKey(date: string) {
  const [day, month, year] = date.split("/");
  return `${year}-${month}-${day}`;
}
