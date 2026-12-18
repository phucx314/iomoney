import { DebtPayment, DebtSummary, Transaction } from "../domain/types";
import { database } from "./database";
import { addLegacyPaymentToLedgerInside, convertDebtToDeferredInside, getDebtSummary, listLegacyPaymentsInside } from "./debtRepository";
import { captureTransactionUndoInside, DebtUndoSnapshot, recordDebtSnapshotsUndoInside, snapshotDebtInside } from "./maintenanceRepository";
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
  /** Nothing left to pay (or to collect). */
  fullyPaid: boolean;
  /** What is still owed; 0 when fully paid. */
  remaining: number;
  /** Payments saved by the older version with no ledger row (amount, date, account). */
  legacyPayments: DebtPayment[];
  /** Payments that already have a ledger row: they follow the answer on their own. */
  ledgerPaymentCount: number;
  /** Sum of those payments (marked as transactions in the old version). */
  ledgerPaymentTotal: number;
  /** What "Keep everything as before" does with this card (see keepAsBeforeAnswer). */
  keepAsBefore: "cash" | "deferred";
};

/** How a card is answered. `addPaymentIds`: legacy payments of that debt to put into the ledger. */
export type LegacyDebtAnswer = {
  answer: "cash" | "deferred";
  /** Needed for "deferred" (unless the debt already is pay later). */
  category?: string;
  addPaymentIds?: number[];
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

/** Still owed first, fully paid after; oldest card first within each group. */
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
    const legacyPayments = await listLegacyPaymentsInside(db, debtId);
    const remaining = Math.max(0, debt.remainingAmount);
    const ledger = await ledgerPaymentRowsInside(db, debtId);
    reviews.push({
      itemId: item.id,
      debt,
      fullyPaid: remaining <= 0.000001,
      remaining,
      legacyPayments,
      ledgerPaymentCount: ledger.length,
      ledgerPaymentTotal: ledger.reduce((sum, row) => sum + Math.abs(row.amount), 0),
      keepAsBefore: keepAsBeforeAnswer(debt.direction, ledger.length)
    });
  }
  return [...reviews.filter((review) => !review.fullyPaid), ...reviews.filter((review) => review.fullyPaid)];
}

/**
 * Answers "did money really change hands when this debt was made?".
 * - "cash" (yes): the debt stays as it is (opening row = debt money on its date).
 * - "deferred" (no, pay later): with a category, the debt is converted: its opening row goes
 *   to Trash and payments that have a ledger row become expense / income in that category.
 * In both cases the legacy payments listed in `addPaymentIds` go into the ledger, as the
 * debt's kind says (cash: debt repayment; pay later: expense / income). Legacy payments left
 * out stay out of the ledger. One Undo entry puts everything back and opens the card again.
 */
export async function resolveLegacyDebt(itemId: number, answer: "cash" | "deferred", options: Omit<LegacyDebtAnswer, "answer"> | string = {}) {
  const choice = typeof options === "string" ? { category: options } : options;
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const snapshot = await resolveLegacyDebtInside(db, itemId, { answer, ...choice }, now);
    await recordDebtSnapshotsUndoInside(db, [snapshot], answer === "cash" ? t("Answered old debt: money through your account") : t("Answered old debt: pay later"));
  });
}

/**
 * The same answer for several cards at once (e.g. every fully paid old debt). With
 * `addLegacyPayments`, every legacy payment of those debts goes into the ledger. All or nothing,
 * with one Undo entry for the whole batch.
 */
export async function resolveLegacyDebts(
  itemIds: number[],
  answer: "cash" | "deferred",
  options: { category?: string; addLegacyPayments: boolean; undoLabel?: string }
): Promise<number> {
  const ids = [...new Set(itemIds)];
  if (ids.length === 0) return 0;
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const snapshots: DebtUndoSnapshot[] = [];
    for (const itemId of ids) {
      const debtId = await reviewDebtIdInside(db, itemId);
      const addPaymentIds = options.addLegacyPayments ? (await listLegacyPaymentsInside(db, debtId)).map((payment) => payment.id) : [];
      snapshots.push(await resolveLegacyDebtInside(db, itemId, { answer, category: options.category, addPaymentIds }, now));
    }
    await recordDebtSnapshotsUndoInside(db, snapshots, options.undoLabel ?? t("Answered {{count}} old debts", { count: snapshots.length }));
  });
  return ids.length;
}

/**
 * The answer that gives the numbers the old version showed. The old app counted a repayment
 * the user marked as a transaction (report group "debt_payment") as an expense, and counted
 * neither lending, borrowing nor repayments received. So:
 * - money I owed with at least one repayment in the ledger: "pay later", which turns those
 *   rows into expense again (the opening row goes to Trash);
 * - everything else: "money moved", nothing changes.
 * Old payments that were not marked as transactions stay out of the ledger either way.
 */
export function keepAsBeforeAnswer(direction: DebtSummary["direction"], ledgerPaymentCount: number): "cash" | "deferred" {
  return direction === "i_owe_them" && ledgerPaymentCount > 0 ? "deferred" : "cash";
}

/** Live ledger rows of a debt's payments, oldest first. */
async function ledgerPaymentRowsInside(db: Awaited<ReturnType<typeof database>>, debtId: number) {
  return db.getAllAsync<{ id: number; amount: number; category: string }>(
    `SELECT t.id, t.amount, t.category FROM transactions t
     JOIN debt_payments p ON p.id = t.debt_payment_id
     WHERE p.debt_id = ? AND p.deleted_at IS NULL AND t.deleted_at IS NULL
     ORDER BY t.id`,
    [debtId]
  );
}

/**
 * "Keep everything as before": answers every given old-debt card so that income and expense
 * come out as the old version counted them (keepAsBeforeAnswer). A debt that becomes "pay
 * later" keeps the category its repayment rows already had (e.g. "Debt - payment").
 * All or nothing, one Undo entry that brings all the questions back.
 */
export async function keepLegacyDebtsAsBefore(itemIds: number[]): Promise<number> {
  const ids = [...new Set(itemIds)];
  if (ids.length === 0) return 0;
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const snapshots: DebtUndoSnapshot[] = [];
    for (const itemId of ids) {
      const debtId = await reviewDebtIdInside(db, itemId);
      const debt = await db.getFirstAsync<{ direction: DebtSummary["direction"] }>("SELECT direction FROM debts WHERE id = ?", [debtId]);
      const rows = await ledgerPaymentRowsInside(db, debtId);
      const answer = keepAsBeforeAnswer(debt?.direction ?? "they_owe_me", rows.length);
      const category = rows.find((row) => row.category?.trim())?.category.trim() || "Debt - payment";
      snapshots.push(await resolveLegacyDebtInside(db, itemId, { answer, category: answer === "deferred" ? category : undefined, addPaymentIds: [] }, now));
    }
    await recordDebtSnapshotsUndoInside(db, snapshots, t("Kept {{count}} old debts as before", { count: snapshots.length }));
  });
  return ids.length;
}

async function reviewDebtIdInside(db: Awaited<ReturnType<typeof database>>, itemId: number) {
  const item = await db.getFirstAsync<{ payload: string }>("SELECT payload FROM legacy_review_items WHERE id = ? AND kind = 'legacy_debt' AND resolved_at IS NULL", [itemId]);
  if (!item) throw new Error(t("This item was already answered."));
  return (JSON.parse(item.payload) as { debtId: number }).debtId;
}

async function resolveLegacyDebtInside(db: Awaited<ReturnType<typeof database>>, itemId: number, choice: LegacyDebtAnswer, now: string) {
  const debtId = await reviewDebtIdInside(db, itemId);
  const debt = await db.getFirstAsync<{ kind: string; deleted_at: string | null }>("SELECT kind, deleted_at FROM debts WHERE id = ?", [debtId]);
  if (!debt || debt.deleted_at) throw new Error(t("Debt not found."));
  const snapshot = await snapshotDebtInside(db, debtId, itemId);
  if (!snapshot) throw new Error(t("Debt not found."));
  if (choice.answer === "deferred") {
    if (choice.category?.trim()) await convertDebtToDeferredInside(db, debtId, choice.category, now);
    else if (debt.kind !== "deferred") throw new Error(t("Choose a category for the payments."));
  }
  // Only this debt's own legacy payments; anything else in the list is ignored.
  const own = new Set((await listLegacyPaymentsInside(db, debtId)).map((payment) => payment.id));
  for (const paymentId of choice.addPaymentIds ?? []) {
    if (own.has(paymentId)) await addLegacyPaymentToLedgerInside(db, paymentId, now);
  }
  await db.runAsync("UPDATE legacy_review_items SET resolved_at = ?, resolution = ? WHERE id = ?", [now, choice.answer, itemId]);
  return snapshot;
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
