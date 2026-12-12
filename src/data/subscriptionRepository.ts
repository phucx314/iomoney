import {
  compareDates,
  dateOf,
  findRenewalRow,
  isDate,
  isDue,
  LedgerRow,
  addDays,
  MATCH_DAYS,
  renewalAfter,
  rolledRenewal,
  statusOn,
  Subscription,
  SubscriptionCycleUnit,
  SubscriptionPayment,
  SubscriptionStatus,
  trialEndingSoon
} from "../domain/subscriptions";
import { formatVnd } from "../shared/format";
import { t } from "../i18n";
import { database } from "./database";
import { captureTransactionCreateUndoInside } from "./maintenanceRepository";
import { createNotification } from "./notificationRepository";

/**
 * Subscriptions and the renewals settled for them (domain/subscriptions.ts). A subscription never
 * adds a ledger row by itself: a renewal is either found in the ledger (and linked), or recorded
 * when the user says it was charged. Rows are only soft deleted.
 */

type Db = Awaited<ReturnType<typeof database>>;

export const SUBSCRIPTIONS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS subscriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uid TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    amount REAL NOT NULL,
    cycle_count INTEGER NOT NULL DEFAULT 1,
    cycle_unit TEXT NOT NULL DEFAULT 'month',
    anchor_date TEXT NOT NULL,
    next_renewal TEXT NOT NULL,
    account TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT '',
    note TEXT NOT NULL DEFAULT '',
    start_date TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'active',
    trial_end TEXT NOT NULL DEFAULT '',
    end_date TEXT NOT NULL DEFAULT '',
    notified_due TEXT NOT NULL DEFAULT '',
    notified_trial TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );
  CREATE TABLE IF NOT EXISTS subscription_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uid TEXT NOT NULL UNIQUE,
    subscription_uid TEXT NOT NULL,
    due_date TEXT NOT NULL,
    transaction_uid TEXT NOT NULL DEFAULT '',
    amount REAL NOT NULL,
    linked TEXT NOT NULL DEFAULT 'manual',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_subscription_payments_due ON subscription_payments(subscription_uid, due_date) WHERE deleted_at IS NULL;`;

type DbSubscription = {
  id: number;
  uid: string;
  name: string;
  amount: number;
  cycle_count: number;
  cycle_unit: string;
  anchor_date: string;
  next_renewal: string;
  account: string;
  category: string;
  note: string;
  start_date: string;
  status: string;
  trial_end: string;
  end_date: string;
  notified_due: string;
  notified_trial: string;
  created_at: string;
  updated_at: string;
};

type DbPayment = {
  id: number;
  uid: string;
  subscription_uid: string;
  due_date: string;
  transaction_uid: string;
  amount: number;
  linked: string;
  created_at: string;
  updated_at: string;
};

const UNITS: SubscriptionCycleUnit[] = ["week", "month", "year"];
const STATUSES: SubscriptionStatus[] = ["active", "trial", "cancelled", "ended", "paused"];

function fromDb(row: DbSubscription): Subscription {
  return {
    id: row.id,
    uid: row.uid,
    name: row.name,
    amount: row.amount,
    cycleCount: row.cycle_count,
    cycleUnit: UNITS.includes(row.cycle_unit as SubscriptionCycleUnit) ? (row.cycle_unit as SubscriptionCycleUnit) : "month",
    anchorDate: row.anchor_date,
    nextRenewal: row.next_renewal,
    account: row.account,
    category: row.category,
    note: row.note,
    startDate: row.start_date,
    status: STATUSES.includes(row.status as SubscriptionStatus) ? (row.status as SubscriptionStatus) : "active",
    trialEnd: row.trial_end,
    endDate: row.end_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function paymentFromDb(row: DbPayment): SubscriptionPayment {
  return {
    id: row.id,
    uid: row.uid,
    subscriptionUid: row.subscription_uid,
    dueDate: row.due_date,
    transactionUid: row.transaction_uid,
    amount: row.amount,
    linked: row.linked === "auto" ? "auto" : "manual",
    createdAt: row.created_at
  };
}

function makeUid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Live subscriptions, by id. */
export async function listSubscriptions(): Promise<Subscription[]> {
  const db = await database();
  return (await db.getAllAsync<DbSubscription>("SELECT * FROM subscriptions WHERE deleted_at IS NULL ORDER BY id")).map(fromDb);
}

async function getInside(db: Db, id: number) {
  const row = await db.getFirstAsync<DbSubscription>("SELECT * FROM subscriptions WHERE id = ?", [id]);
  return row ? fromDb(row) : null;
}

export async function getSubscription(id: number) {
  return getInside(await database(), id);
}

/**
 * Settled renewals whose ledger row is still there (a payment whose row was deleted no longer
 * counts as paid), oldest first.
 */
export async function listSubscriptionPayments(): Promise<SubscriptionPayment[]> {
  const db = await database();
  const rows = await db.getAllAsync<DbPayment>(
    `SELECT p.* FROM subscription_payments p
     JOIN transactions t ON t.uid = p.transaction_uid AND t.deleted_at IS NULL
     WHERE p.deleted_at IS NULL ORDER BY p.id`
  );
  return rows.map(paymentFromDb);
}

// ---------------------------------------------------------------------------
// Editing
// ---------------------------------------------------------------------------

export type SubscriptionDraft = {
  name: string;
  amount: number;
  cycleCount: number;
  cycleUnit: SubscriptionCycleUnit;
  nextRenewal: string;
  account: string;
  category: string;
  note: string;
  startDate: string;
  /** A free trial until `trialEnd` (a new subscription, or one still in its trial). */
  trial: boolean;
  trialEnd: string;
};

/** The draft checked: a name, a price, a cycle, real dates. Throws with a message for the form. */
function checked(draft: SubscriptionDraft): SubscriptionDraft {
  const name = draft.name.trim();
  if (!name) throw new Error(t("Enter a name."));
  if (!(draft.amount > 0)) throw new Error(t("Enter a price."));
  if (!(draft.cycleCount >= 1)) throw new Error(t("Enter how often it renews."));
  if (!isDate(draft.nextRenewal)) throw new Error(t("Choose the next renewal date."));
  if (draft.trial && !isDate(draft.trialEnd)) throw new Error(t("Choose when the trial ends."));
  return { ...draft, name, amount: Math.round(draft.amount), cycleCount: Math.round(draft.cycleCount), note: draft.note.trim() };
}

export async function createSubscription(input: SubscriptionDraft) {
  const draft = checked(input);
  const db = await database();
  const now = new Date().toISOString();
  const result = await db.runAsync(
    `INSERT INTO subscriptions
       (uid, name, amount, cycle_count, cycle_unit, anchor_date, next_renewal, account, category, note, start_date, status, trial_end, end_date, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, NULL)`,
    [
      makeUid("sub"),
      draft.name,
      draft.amount,
      draft.cycleCount,
      draft.cycleUnit,
      draft.nextRenewal,
      draft.nextRenewal,
      draft.account,
      draft.category,
      draft.note,
      isDate(draft.startDate) ? draft.startDate : "",
      draft.trial ? "trial" : "active",
      draft.trial ? draft.trialEnd : "",
      now,
      now
    ]
  );
  return Number(result.lastInsertRowId);
}

/**
 * Edits a subscription. A new renewal date or cycle restarts the count of renewals from that date.
 * The trial switch only applies while it is a trial or active.
 */
export async function updateSubscription(id: number, input: SubscriptionDraft) {
  const draft = checked(input);
  const db = await database();
  const saved = await getInside(db, id);
  if (!saved) throw new Error("subscription not found");
  const rescheduled = saved.nextRenewal !== draft.nextRenewal || saved.cycleCount !== draft.cycleCount || saved.cycleUnit !== draft.cycleUnit;
  const status: SubscriptionStatus = saved.status === "trial" || saved.status === "active" ? (draft.trial ? "trial" : "active") : saved.status;
  await db.runAsync(
    `UPDATE subscriptions SET name = ?, amount = ?, cycle_count = ?, cycle_unit = ?, anchor_date = ?, next_renewal = ?, account = ?, category = ?, note = ?,
       start_date = ?, status = ?, trial_end = ?, updated_at = ? WHERE id = ?`,
    [
      draft.name,
      draft.amount,
      draft.cycleCount,
      draft.cycleUnit,
      rescheduled ? draft.nextRenewal : saved.anchorDate,
      draft.nextRenewal,
      draft.account,
      draft.category,
      draft.note,
      isDate(draft.startDate) ? draft.startDate : "",
      status,
      status === "trial" ? draft.trialEnd : saved.trialEnd,
      new Date().toISOString(),
      id
    ]
  );
}

/** What changes when a subscription is cancelled, paused, resumed or settled: kept for Undo. */
export type SubscriptionState = Pick<Subscription, "id" | "status" | "nextRenewal" | "anchorDate" | "endDate" | "trialEnd">;

async function stateInside(db: Db, id: number): Promise<SubscriptionState> {
  const saved = await getInside(db, id);
  if (!saved) throw new Error("subscription not found");
  return { id, status: saved.status, nextRenewal: saved.nextRenewal, anchorDate: saved.anchorDate, endDate: saved.endDate, trialEnd: saved.trialEnd };
}

async function writeStateInside(db: Db, state: SubscriptionState, now: string) {
  await db.runAsync("UPDATE subscriptions SET status = ?, next_renewal = ?, anchor_date = ?, end_date = ?, trial_end = ?, updated_at = ? WHERE id = ?", [
    state.status,
    state.nextRenewal,
    state.anchorDate,
    state.endDate,
    state.trialEnd,
    now,
    state.id
  ]);
}

/** Puts back a state taken before (Undo). */
export async function restoreSubscriptionState(state: SubscriptionState) {
  const db = await database();
  await writeStateInside(db, state, new Date().toISOString());
}

/** Turns off renewing: usable until `endDate`, then ended. Returns the state before. */
export async function cancelSubscription(id: number, endDate: string) {
  if (!isDate(endDate)) throw new Error(t("Choose the last day you can use it."));
  const db = await database();
  const before = await stateInside(db, id);
  await writeStateInside(db, { ...before, status: "cancelled", endDate }, new Date().toISOString());
  return before;
}

/** No renewals while paused. Returns the state before. */
export async function pauseSubscription(id: number) {
  const db = await database();
  const before = await stateInside(db, id);
  await writeStateInside(db, { ...before, status: "paused" }, new Date().toISOString());
  return before;
}

/** Renews again: the next renewal is the first one from today on. Returns the state before. */
export async function resumeSubscription(id: number, today = dateOf(new Date())) {
  const db = await database();
  const before = await stateInside(db, id);
  const saved = await getInside(db, id);
  if (!saved) throw new Error("subscription not found");
  const next = compareDates(saved.nextRenewal, today) >= 0 ? saved.nextRenewal : renewalAfter(saved.anchorDate, saved, addDays(today, -1));
  await writeStateInside(db, { ...before, status: "active", endDate: "", nextRenewal: next }, new Date().toISOString());
  return before;
}

/** To Trash (soft delete); restoreSubscription brings it back. */
export async function deleteSubscription(id: number) {
  const db = await database();
  const now = new Date().toISOString();
  await db.runAsync("UPDATE subscriptions SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, id]);
}

export async function restoreSubscription(id: number) {
  const db = await database();
  await db.runAsync("UPDATE subscriptions SET deleted_at = NULL, updated_at = ? WHERE id = ?", [new Date().toISOString(), id]);
}

// ---------------------------------------------------------------------------
// Settling a renewal
// ---------------------------------------------------------------------------

/** What recording a renewal did, for Undo. */
export type RenewalRecord = { before: SubscriptionState; paymentId: number; transactionId: number };

/**
 * The user says the renewal was charged: an expense is added to the ledger (dated on the renewal,
 * or today when that is earlier), linked to this renewal, and the next renewal moves one cycle on.
 * One renewal is paid once: a second record of it is refused.
 */
export async function recordRenewal(id: number, payment: { amount: number; account: string }, today = dateOf(new Date())): Promise<RenewalRecord> {
  const amount = Math.round(Math.abs(payment.amount));
  if (!(amount > 0)) throw new Error(t("Enter a price."));
  const db = await database();
  const now = new Date().toISOString();
  let record: RenewalRecord | null = null;
  await db.withTransactionAsync(async () => {
    const saved = await getInside(db, id);
    if (!saved) throw new Error("subscription not found");
    const dueDate = saved.nextRenewal;
    const paid = await db.getFirstAsync<{ id: number }>("SELECT id FROM subscription_payments WHERE subscription_uid = ? AND due_date = ? AND deleted_at IS NULL", [saved.uid, dueDate]);
    if (paid) throw new Error(t("This renewal is already recorded."));
    const before = await stateInside(db, id);
    const txUid = makeUid("sub-tx");
    const date = compareDates(dueDate, today) <= 0 ? dueDate : today;
    const tx = await db.runAsync(
      `INSERT INTO transactions
         (uid, external_id, note, amount, category, report_group, debt_id, account, currency, date, event, exclude_report, important, created_at, updated_at, deleted_at)
       VALUES (?, NULL, ?, ?, ?, 'expense', NULL, ?, 'VND', ?, '', 0, 0, ?, ?, NULL)`,
      [txUid, saved.name, -amount, saved.category, payment.account, date, now, now]
    );
    const transactionId = Number(tx.lastInsertRowId);
    await captureTransactionCreateUndoInside(db, [transactionId], t("Added transaction"));
    const pay = await db.runAsync(
      `INSERT INTO subscription_payments (uid, subscription_uid, due_date, transaction_uid, amount, linked, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, 'manual', ?, ?, NULL)`,
      [makeUid("subpay"), saved.uid, dueDate, txUid, amount, now, now]
    );
    await writeStateInside(db, { ...before, nextRenewal: rolledRenewal(saved) }, now);
    record = { before, paymentId: Number(pay.lastInsertRowId), transactionId };
  });
  return record as unknown as RenewalRecord;
}

/** Undo of recordRenewal: the ledger row and the payment go to Trash, the renewal is due again. */
export async function undoRenewal(record: RenewalRecord) {
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync("UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, record.transactionId]);
    await db.runAsync("UPDATE subscription_payments SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, record.paymentId]);
    await writeStateInside(db, record.before, now);
  });
}

/** Not charged this time (or not known): the next renewal moves one cycle on, nothing is recorded. Returns the state before. */
export async function skipRenewal(id: number) {
  const db = await database();
  const before = await stateInside(db, id);
  const saved = await getInside(db, id);
  if (!saved) throw new Error("subscription not found");
  await writeStateInside(db, { ...before, nextRenewal: rolledRenewal(saved) }, new Date().toISOString());
  return before;
}

/** The user had cancelled it before this renewal: ended, usable until the day before. Returns the state before. */
export async function endAtRenewal(id: number) {
  const db = await database();
  const before = await stateInside(db, id);
  await writeStateInside(db, { ...before, status: "ended", endDate: isDate(before.nextRenewal) ? addDays(before.nextRenewal, -1) : before.endDate }, new Date().toISOString());
  return before;
}

// ---------------------------------------------------------------------------
// Upkeep: run on start and when the app comes back
// ---------------------------------------------------------------------------

const sortKey = (date: string) => date.split("/").reverse().join("");

export type UpkeepResult = {
  /** Renewals found in the ledger and linked without asking. */
  linked: { name: string; dueDate: string; amount: number }[];
  /** Subscriptions whose status moved on (trial over, cancelled ended). */
  changed: number;
};

/**
 * Brings every subscription up to `today`: ended and active statuses as their dates pass, then each
 * due renewal that already has a matching ledger expense is linked to it (oldest renewal first,
 * one row per renewal) and the next renewal moves on. Renewals with no match stay due for the user.
 */
export async function runSubscriptionUpkeep(today = dateOf(new Date())): Promise<UpkeepResult> {
  const db = await database();
  const result: UpkeepResult = { linked: [], changed: 0 };
  await db.withTransactionAsync(async () => {
    const now = new Date().toISOString();
    const rows = (await db.getAllAsync<DbSubscription>("SELECT * FROM subscriptions WHERE deleted_at IS NULL")).map(fromDb);
    for (const item of rows) {
      const next = statusOn(item, today);
      if (!next) continue;
      item.status = next;
      result.changed += 1;
      await db.runAsync("UPDATE subscriptions SET status = ?, updated_at = ? WHERE id = ?", [next, now, item.id]);
    }
    const due = rows.filter((item) => isDue(item, today));
    if (due.length === 0) return;
    // Expenses dated around the due renewals, not linked to one yet.
    const first = due.reduce((min, item) => (compareDates(item.nextRenewal, min) < 0 ? item.nextRenewal : min), today);
    const ledger = await db.getAllAsync<LedgerRow>(
      `SELECT uid, note, amount, date FROM transactions
       WHERE deleted_at IS NULL AND amount < 0 AND debt_id IS NULL AND debt_payment_id IS NULL AND transfer_id IS NULL
         AND substr(date, 7, 4) || substr(date, 4, 2) || substr(date, 1, 2) BETWEEN ? AND ?`,
      [sortKey(addDays(first, -MATCH_DAYS)), sortKey(addDays(today, MATCH_DAYS))]
    );
    const taken = new Set(
      (await db.getAllAsync<{ transaction_uid: string }>("SELECT transaction_uid FROM subscription_payments WHERE deleted_at IS NULL")).map((row) => row.transaction_uid)
    );
    for (const item of due) {
      while (isDue(item, today)) {
        const row = findRenewalRow(item, item.nextRenewal, ledger, taken);
        if (!row) break;
        taken.add(row.uid);
        const amount = Math.round(Math.abs(row.amount));
        await db.runAsync(
          `INSERT OR IGNORE INTO subscription_payments (uid, subscription_uid, due_date, transaction_uid, amount, linked, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, 'auto', ?, ?, NULL)`,
          [makeUid("subpay"), item.uid, item.nextRenewal, row.uid, amount, now, now]
        );
        result.linked.push({ name: item.name, dueDate: item.nextRenewal, amount });
        item.nextRenewal = rolledRenewal(item);
        await db.runAsync("UPDATE subscriptions SET next_renewal = ?, updated_at = ? WHERE id = ?", [item.nextRenewal, now, item.id]);
      }
    }
  });
  return result;
}

/**
 * One bell notification per due renewal and per trial about to end, never twice for the same date.
 * The texts are only reminders: answering happens on the Subscriptions page.
 */
export async function notifySubscriptions(today = dateOf(new Date())) {
  const db = await database();
  const rows = (await db.getAllAsync<DbSubscription>("SELECT * FROM subscriptions WHERE deleted_at IS NULL")).map((row) => ({ item: fromDb(row), row }));
  for (const { item, row } of rows) {
    if (isDue(item, today) && row.notified_due !== item.nextRenewal) {
      await createNotification({
        type: "warning",
        message: t("{{name}} renewed on {{date}} for {{amount}}. Was it charged?", { name: item.name, date: item.nextRenewal, amount: formatVnd(item.amount) }),
        targetType: "subscription",
        targetId: item.id
      });
      await db.runAsync("UPDATE subscriptions SET notified_due = ? WHERE id = ?", [item.nextRenewal, item.id]);
    }
    if (trialEndingSoon(item, today) && row.notified_trial !== item.trialEnd) {
      await createNotification({
        type: "warning",
        message: t("The {{name}} trial ends on {{date}}. Cancel it before then if you do not want to pay {{amount}}.", { name: item.name, date: item.trialEnd, amount: formatVnd(item.amount) }),
        targetType: "subscription",
        targetId: item.id
      });
      await db.runAsync("UPDATE subscriptions SET notified_trial = ? WHERE id = ?", [item.trialEnd, item.id]);
    }
  }
}

// ---------------------------------------------------------------------------
// Backup
// ---------------------------------------------------------------------------

/** A subscription as written to a backup (everything but the local id). */
export type SubscriptionRecord = Omit<Subscription, "id"> & { deletedAt: string | null };
export type SubscriptionPaymentRecord = Omit<SubscriptionPayment, "id"> & { updatedAt: string; deletedAt: string | null };

export async function allSubscriptionsForExport(): Promise<SubscriptionRecord[]> {
  const db = await database();
  const rows = await db.getAllAsync<DbSubscription & { deleted_at: string | null }>("SELECT * FROM subscriptions ORDER BY id");
  return rows.map((row) => {
    const { id: _id, ...item } = fromDb(row);
    return { ...item, deletedAt: row.deleted_at };
  });
}

export async function allSubscriptionPaymentsForExport(): Promise<SubscriptionPaymentRecord[]> {
  const db = await database();
  const rows = await db.getAllAsync<DbPayment & { deleted_at: string | null }>("SELECT * FROM subscription_payments ORDER BY id");
  return rows.map((row) => {
    const { id: _id, ...item } = paymentFromDb(row);
    return { ...item, updatedAt: row.updated_at, deletedAt: row.deleted_at };
  });
}

/** Writes subscriptions from a backup, by uid; one here with a newer change stays unless `replace`. */
export async function importSubscriptionsInside(db: Db, records: SubscriptionRecord[], payments: SubscriptionPaymentRecord[], replace = false) {
  for (const item of records) {
    if (!item.uid || !item.name || !isDate(item.nextRenewal)) continue;
    await db.runAsync(
      `INSERT INTO subscriptions
         (uid, name, amount, cycle_count, cycle_unit, anchor_date, next_renewal, account, category, note, start_date, status, trial_end, end_date, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(uid) DO UPDATE SET
         name = excluded.name, amount = excluded.amount, cycle_count = excluded.cycle_count, cycle_unit = excluded.cycle_unit,
         anchor_date = excluded.anchor_date, next_renewal = excluded.next_renewal, account = excluded.account, category = excluded.category,
         note = excluded.note, start_date = excluded.start_date, status = excluded.status, trial_end = excluded.trial_end,
         end_date = excluded.end_date, updated_at = excluded.updated_at, deleted_at = excluded.deleted_at
       ${replace ? "" : "WHERE excluded.updated_at > subscriptions.updated_at"}`,
      [
        item.uid,
        item.name,
        Math.round(item.amount),
        Math.max(1, Math.round(item.cycleCount)),
        UNITS.includes(item.cycleUnit) ? item.cycleUnit : "month",
        isDate(item.anchorDate) ? item.anchorDate : item.nextRenewal,
        item.nextRenewal,
        item.account,
        item.category,
        item.note,
        item.startDate,
        STATUSES.includes(item.status) ? item.status : "active",
        item.trialEnd,
        item.endDate,
        item.createdAt,
        item.updatedAt,
        item.deletedAt
      ]
    );
  }
  for (const item of payments) {
    if (!item.uid || !item.subscriptionUid || !isDate(item.dueDate)) continue;
    // A renewal already paid here under another uid is not paid twice.
    const same = await db.getFirstAsync<{ uid: string }>(
      "SELECT uid FROM subscription_payments WHERE subscription_uid = ? AND due_date = ? AND deleted_at IS NULL AND uid <> ?",
      [item.subscriptionUid, item.dueDate, item.uid]
    );
    if (same && !item.deletedAt) continue;
    await db.runAsync(
      `INSERT INTO subscription_payments (uid, subscription_uid, due_date, transaction_uid, amount, linked, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(uid) DO UPDATE SET transaction_uid = excluded.transaction_uid, amount = excluded.amount, linked = excluded.linked,
         updated_at = excluded.updated_at, deleted_at = excluded.deleted_at
       ${replace ? "" : "WHERE excluded.updated_at > subscription_payments.updated_at"}`,
      [item.uid, item.subscriptionUid, item.dueDate, item.transactionUid, Math.round(item.amount), item.linked === "auto" ? "auto" : "manual", item.createdAt, item.updatedAt || item.createdAt, item.deletedAt]
    );
  }
}

export async function importSubscriptions(records: SubscriptionRecord[], payments: SubscriptionPaymentRecord[]) {
  const db = await database();
  await db.withTransactionAsync(async () => {
    await importSubscriptionsInside(db, records, payments);
  });
}
