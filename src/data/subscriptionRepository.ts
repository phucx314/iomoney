import {
  compareDates,
  dateOf,
  findRenewalRow,
  forecastVnd,
  isDate,
  isDue,
  LedgerRow,
  addDays,
  MATCH_DAYS,
  renewalAfter,
  rolledRenewal,
  parseKeywords,
  periodOf,
  Rates,
  roundPrice,
  splitShares,
  statusOn,
  Subscription,
  SubscriptionMember,
  SubscriptionCycleUnit,
  SubscriptionPayment,
  SubscriptionStatus,
  trialEndingSoon,
  withLearnedRates
} from "../domain/subscriptions";
import { effectiveRates } from "../domain/exchangeRates";
import { cleanRemindDays, cleanRemindTime, isBill } from "../domain/bills";
import type { SubscriptionKind } from "../domain/subscriptions";
import { formatVnd } from "../shared/format";
import { t } from "../i18n";
import { database } from "./database";
import { insertDebtInside } from "./debtRepository";
import { getSetting, setSetting } from "./settingsRepository";
import { getFetchedRates } from "./exchangeRateRepository";
import { normalizeManageUrl } from "../domain/manageLinks";
import { subscriptionDraftProblem } from "../domain/subscriptionDraft";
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
  CREATE UNIQUE INDEX IF NOT EXISTS idx_subscription_payments_due ON subscription_payments(subscription_uid, due_date) WHERE deleted_at IS NULL;
  CREATE TABLE IF NOT EXISTS subscription_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uid TEXT NOT NULL UNIQUE,
    subscription_uid TEXT NOT NULL,
    counterparty_uid TEXT NOT NULL,
    share REAL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );
  CREATE TABLE IF NOT EXISTS subscription_share_debts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    payment_uid TEXT NOT NULL,
    member_uid TEXT NOT NULL,
    debt_uid TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_subscription_share_debts ON subscription_share_debts(payment_uid, member_uid);`;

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
  auto_debts: number;
  currency: string;
  merchant_keywords: string;
  manage_url: string | null;
  icon_slug: string | null;
  kind?: string | null;
  remind_days?: number | null;
  remind_time?: string | null;
  record_on_paid?: number | null;
  paid_unconfirmed?: string | null;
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
  currency: string;
  original_amount: number | null;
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
    autoDebts: row.auto_debts !== 0,
    currency: row.currency || "VND",
    merchantKeywords: parseKeywords(row.merchant_keywords ?? ""),
    manageUrl: row.manage_url ?? "",
    iconSlug: row.icon_slug ?? "",
    kind: row.kind === "bill" ? "bill" : "subscription",
    remindDays: cleanRemindDays(row.remind_days),
    remindTime: cleanRemindTime(row.remind_time),
    recordOnPaid: row.record_on_paid === 1,
    paidUnconfirmed: isDate(row.paid_unconfirmed ?? "") ? (row.paid_unconfirmed as string) : "",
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
    currency: row.currency || "VND",
    originalAmount: row.original_amount ?? null,
    createdAt: row.created_at
  };
}

function makeUid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Live subscriptions, by id, each with its learned rate (from its paid renewals). */
export async function listSubscriptions(): Promise<Subscription[]> {
  const db = await database();
  const rows = (await db.getAllAsync<DbSubscription>("SELECT * FROM subscriptions WHERE deleted_at IS NULL ORDER BY id")).map(fromDb);
  return withLearnedRates(rows, await foreignPaymentsInside(db));
}

/** Paid renewals in another currency whose ledger row is still there: what learned rates come from. */
async function foreignPaymentsInside(db: Db) {
  const rows = await db.getAllAsync<DbPayment>(
    `SELECT p.* FROM subscription_payments p
     JOIN transactions t ON t.uid = p.transaction_uid AND t.deleted_at IS NULL
     WHERE p.deleted_at IS NULL AND p.currency <> 'VND' AND p.original_amount > 0`
  );
  return rows.map(paymentFromDb);
}

async function getInside(db: Db, id: number) {
  const row = await db.getFirstAsync<DbSubscription>("SELECT * FROM subscriptions WHERE id = ?", [id]);
  if (!row) return null;
  const item = fromDb(row);
  return item.currency === "VND" ? item : withLearnedRates([item], await foreignPaymentsInside(db))[0];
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
  /** "VND" when left out. */
  currency?: string;
  merchantKeywords?: string[];
  /** Where it is managed or cancelled; "" or left out: none. */
  manageUrl?: string;
  /** Its icon: a brand slug, "monogram", or ""/left out to match by name or link. */
  iconSlug?: string;
  /** "bill": a bill reminded before its due date (left out: a subscription). */
  kind?: SubscriptionKind;
  /** Where renewals count from when not the next renewal itself (a bill due on the 31st: billAnchor). */
  anchorDate?: string;
  remindDays?: number;
  remindTime?: string;
  recordOnPaid?: boolean;
};

/** An icon choice as kept: a slug (lower-case letters and digits), "monogram", or "". */
function cleanIconSlug(value: string | undefined) {
  return value && /^[a-z0-9]{1,40}$/.test(value) ? value : "";
}

/** Where renewals count from: the draft's anchor when it is a real date on or before the next renewal (and leads to it), else the next renewal. */
function anchorOf(draft: SubscriptionDraft) {
  const anchor = draft.anchorDate;
  if (!anchor || !isDate(anchor) || compareDates(anchor, draft.nextRenewal) > 0) return draft.nextRenewal;
  return renewalAfter(anchor, draft, addDays(draft.nextRenewal, -1)) === draft.nextRenewal ? anchor : draft.nextRenewal;
}

/** The draft checked: a name, a price, a cycle, real dates. Throws with a message for the form. */
function checked(draft: SubscriptionDraft): SubscriptionDraft {
  const problem = subscriptionDraftProblem(draft);
  if (problem) throw new Error(problem.message);
  const name = draft.name.trim();
  const currency = draft.currency || "VND";
  const link = normalizeManageUrl(draft.manageUrl ?? "");
  if (!link.ok) throw new Error(t("Enter a web link, e.g. https://netflix.com/account."));
  return {
    ...draft,
    name,
    currency,
    amount: roundPrice(draft.amount, currency),
    cycleCount: Math.round(draft.cycleCount),
    note: draft.note.trim(),
    merchantKeywords: parseKeywords((draft.merchantKeywords ?? []).join(",")),
    manageUrl: link.url,
    iconSlug: cleanIconSlug(draft.iconSlug),
    kind: draft.kind === "bill" ? "bill" : "subscription",
    remindDays: cleanRemindDays(draft.remindDays),
    remindTime: cleanRemindTime(draft.remindTime),
    recordOnPaid: draft.recordOnPaid === true
  };
}

export async function createSubscription(input: SubscriptionDraft) {
  const draft = checked(input);
  const db = await database();
  const now = new Date().toISOString();
  const result = await db.runAsync(
    `INSERT INTO subscriptions
       (uid, name, amount, cycle_count, cycle_unit, anchor_date, next_renewal, account, category, note, start_date, status, trial_end, end_date, currency, merchant_keywords, manage_url, icon_slug,
        kind, remind_days, remind_time, record_on_paid, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    [
      makeUid("sub"),
      draft.name,
      draft.amount,
      draft.cycleCount,
      draft.cycleUnit,
      anchorOf(draft),
      draft.nextRenewal,
      draft.account,
      draft.category,
      draft.note,
      isDate(draft.startDate) ? draft.startDate : "",
      draft.trial ? "trial" : "active",
      draft.trial ? draft.trialEnd : "",
      draft.currency ?? "VND",
      (draft.merchantKeywords ?? []).join(", "),
      draft.manageUrl ?? "",
      draft.iconSlug ?? "",
      draft.kind ?? "subscription",
      draft.remindDays ?? 3,
      draft.remindTime ?? "09:00",
      draft.recordOnPaid ? 1 : 0,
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
  const rescheduled =
    saved.nextRenewal !== draft.nextRenewal ||
    saved.cycleCount !== draft.cycleCount ||
    saved.cycleUnit !== draft.cycleUnit ||
    (draft.anchorDate !== undefined && anchorOf(draft) !== saved.anchorDate);
  const status: SubscriptionStatus = saved.status === "trial" || saved.status === "active" ? (draft.trial ? "trial" : "active") : saved.status;
  await db.runAsync(
    `UPDATE subscriptions SET name = ?, amount = ?, cycle_count = ?, cycle_unit = ?, anchor_date = ?, next_renewal = ?, account = ?, category = ?, note = ?,
       start_date = ?, status = ?, trial_end = ?, currency = ?, merchant_keywords = ?, manage_url = ?, icon_slug = ?, fee_percent = 0,
       kind = ?, remind_days = ?, remind_time = ?, record_on_paid = ?, updated_at = ? WHERE id = ?`,
    [
      draft.name,
      draft.amount,
      draft.cycleCount,
      draft.cycleUnit,
      rescheduled ? anchorOf(draft) : saved.anchorDate,
      draft.nextRenewal,
      draft.account,
      draft.category,
      draft.note,
      isDate(draft.startDate) ? draft.startDate : "",
      status,
      status === "trial" ? draft.trialEnd : saved.trialEnd,
      draft.currency ?? "VND",
      (draft.merchantKeywords ?? []).join(", "),
      draft.manageUrl ?? "",
      draft.iconSlug ?? "",
      draft.kind ?? "subscription",
      draft.remindDays ?? 3,
      draft.remindTime ?? "09:00",
      draft.recordOnPaid ? 1 : 0,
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

/** What recording a renewal did, for Undo (`debtIds`: members' parts made into debts). */
export type RenewalRecord = { before: SubscriptionState; paymentId: number; transactionId: number; debtIds: number[] };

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
    const paymentUid = makeUid("subpay");
    const pay = await db.runAsync(
      `INSERT INTO subscription_payments (uid, subscription_uid, due_date, transaction_uid, amount, linked, currency, original_amount, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, 'manual', ?, ?, ?, ?, NULL)`,
      [paymentUid, saved.uid, dueDate, txUid, amount, saved.currency, saved.currency === "VND" ? null : saved.amount, now, now]
    );
    const debtIds = await shareDebtsInside(db, saved, { uid: paymentUid, amount, dueDate, date }, now);
    await writeStateInside(db, { ...before, nextRenewal: rolledRenewal(saved) }, now);
    record = { before, paymentId: Number(pay.lastInsertRowId), transactionId, debtIds };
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
    // The members' parts of it go too (only debts nothing was paid on yet: a payment back is kept).
    for (const id of record.debtIds) {
      await db.runAsync(
        "UPDATE debts SET deleted_at = ?, updated_at = ? WHERE id = ? AND NOT EXISTS (SELECT 1 FROM debt_payments WHERE debt_id = debts.id AND deleted_at IS NULL)",
        [now, now, id]
      );
    }
    // The links go with them: the renewal is not paid any more.
    await db.runAsync("DELETE FROM subscription_share_debts WHERE payment_uid = (SELECT uid FROM subscription_payments WHERE id = ?)", [record.paymentId]);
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

/**
 * A bill paid. From the app with an amount the user typed, the expense is recorded (a recorded
 * renewal). From its reminder ("Mark paid"), the due date is closed and the expense recorded with
 * the usual amount only when the bill records on paid (off by default); otherwise nothing goes in the
 * ledger and Home asks for the amount (paidUnconfirmed). Only the due date given is settled: a
 * reminder answered after the bill was already paid changes nothing. Returns what happened.
 */
export async function markBillPaid(
  id: number,
  dueDate: string,
  payment: { amount?: number; account?: string; fromReminder?: boolean } = {},
  today = dateOf(new Date())
): Promise<{ kind: "recorded"; record: RenewalRecord } | { kind: "marked"; before: SubscriptionState } | { kind: "already" }> {
  const db = await database();
  const saved = await getInside(db, id);
  const live = await db.getFirstAsync<{ id: number }>("SELECT id FROM subscriptions WHERE id = ? AND deleted_at IS NULL", [id]);
  if (!saved || !live || saved.status !== "active" || saved.nextRenewal !== dueDate) return { kind: "already" };
  const amount = payment.amount ?? (payment.fromReminder && saved.recordOnPaid ? saved.amount : 0);
  if (amount > 0 && saved.currency === "VND") return { kind: "recorded", record: await recordRenewal(id, { amount, account: payment.account || saved.account }, today) };
  const before = await skipRenewal(id);
  // Closed from the reminder with nothing recorded: the amount is asked on Home.
  if (payment.fromReminder) await db.runAsync("UPDATE subscriptions SET paid_unconfirmed = ? WHERE id = ?", [dueDate, id]);
  return { kind: "marked", before };
}

/** "Mark paid" pressed on bill notices while the app was closed: each closes the due date it was about. */
export async function applyBillPaidActions(actions: { billId: number; dueDate: string }[], today = dateOf(new Date())) {
  let settled = 0;
  for (const action of actions) {
    const result = await markBillPaid(action.billId, action.dueDate, { fromReminder: true }, today).catch(() => ({ kind: "already" as const }));
    if (result.kind !== "already") settled += 1;
  }
  return settled;
}

/**
 * The amount of a bill closed from its reminder, confirmed on Home: the expense goes in the ledger,
 * dated on that due date and linked to it (the next due date stays as it is). Returns the ledger
 * row's id, for Undo.
 */
export async function confirmBillPayment(id: number, payment: { amount: number; account: string }) {
  const amount = Math.round(Math.abs(payment.amount));
  if (!(amount > 0)) throw new Error(t("Enter an amount above 0."));
  const db = await database();
  const now = new Date().toISOString();
  let transactionId = 0;
  await db.withTransactionAsync(async () => {
    const saved = await getInside(db, id);
    const dueDate = saved?.paidUnconfirmed ?? "";
    if (!saved || !isDate(dueDate)) throw new Error("bill not found");
    const paid = await db.getFirstAsync<{ id: number }>("SELECT id FROM subscription_payments WHERE subscription_uid = ? AND due_date = ? AND deleted_at IS NULL", [saved.uid, dueDate]);
    const txUid = makeUid("sub-tx");
    if (!paid) {
      const tx = await db.runAsync(
        `INSERT INTO transactions
           (uid, external_id, note, amount, category, report_group, debt_id, account, currency, date, event, exclude_report, important, created_at, updated_at, deleted_at)
         VALUES (?, NULL, ?, ?, ?, 'expense', NULL, ?, 'VND', ?, '', 0, 0, ?, ?, NULL)`,
        [txUid, saved.name, -amount, saved.category, payment.account || saved.account, dueDate, now, now]
      );
      transactionId = Number(tx.lastInsertRowId);
      await captureTransactionCreateUndoInside(db, [transactionId], t("Added transaction"));
      const paymentUid = makeUid("subpay");
      await db.runAsync(
        `INSERT INTO subscription_payments (uid, subscription_uid, due_date, transaction_uid, amount, linked, currency, original_amount, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, 'manual', 'VND', NULL, ?, ?, NULL)`,
        [paymentUid, saved.uid, dueDate, txUid, amount, now, now]
      );
      await shareDebtsInside(db, saved, { uid: paymentUid, amount, dueDate, date: dueDate }, now);
    }
    await db.runAsync("UPDATE subscriptions SET paid_unconfirmed = '', updated_at = ? WHERE id = ?", [now, id]);
  });
  return transactionId;
}

/** "Don't record": the bill closed from its reminder stays paid, with no amount asked any more. */
export async function dismissBillConfirm(id: number) {
  const db = await database();
  await db.runAsync("UPDATE subscriptions SET paid_unconfirmed = '', updated_at = ? WHERE id = ?", [new Date().toISOString(), id]);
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
  /** Members' parts made into debts for the linked renewals. */
  debts: number;
};

/**
 * Brings every subscription up to `today`: ended and active statuses as their dates pass, then each
 * due renewal that already has a matching ledger expense is linked to it (oldest renewal first,
 * one row per renewal) and the next renewal moves on. Renewals with no match stay due for the user.
 */
export async function runSubscriptionUpkeep(today = dateOf(new Date())): Promise<UpkeepResult> {
  const db = await database();
  const result: UpkeepResult = { linked: [], changed: 0, debts: 0 };
  const rates = await getEffectiveRates();
  await db.withTransactionAsync(async () => {
    const now = new Date().toISOString();
    const rows = withLearnedRates((await db.getAllAsync<DbSubscription>("SELECT * FROM subscriptions WHERE deleted_at IS NULL")).map(fromDb), await foreignPaymentsInside(db));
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
        const row = findRenewalRow(item, item.nextRenewal, ledger, taken, rates);
        if (!row) break;
        taken.add(row.uid);
        const amount = Math.round(Math.abs(row.amount));
        const paymentUid = makeUid("subpay");
        const inserted = await db.runAsync(
          `INSERT OR IGNORE INTO subscription_payments (uid, subscription_uid, due_date, transaction_uid, amount, linked, currency, original_amount, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, 'auto', ?, ?, ?, ?, NULL)`,
          [paymentUid, item.uid, item.nextRenewal, row.uid, amount, item.currency, item.currency === "VND" ? null : item.amount, now, now]
        );
        if (inserted.changes > 0) result.debts += (await shareDebtsInside(db, item, { uid: paymentUid, amount, dueDate: item.nextRenewal, date: row.date }, now)).length;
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
/** A reminder made by notifySubscriptions: for the bell, and for a phone notice when reminders are on. */
export type SubscriptionNotice = { subscriptionId: number; kind: "due" | "trial"; message: string };

/** A price in a notice: VND as money, another currency as it is ("20 USD"). */
const noticePrice = (item: Subscription) => (item.currency === "VND" ? formatVnd(item.amount) : `${item.amount} ${item.currency}`);

export async function notifySubscriptions(today = dateOf(new Date())): Promise<SubscriptionNotice[]> {
  const db = await database();
  const rows = (await db.getAllAsync<DbSubscription>("SELECT * FROM subscriptions WHERE deleted_at IS NULL")).map((row) => ({ item: fromDb(row), row }));
  const notices: SubscriptionNotice[] = [];
  for (const { item, row } of rows) {
    if (isDue(item, today) && row.notified_due !== item.nextRenewal) {
      // A bill is reminded on the phone by its own alarms (application/billReminders.ts): the bell only.
      const bill = isBill(item);
      const message = bill
        ? item.amount > 0
          ? t("{{name}} was due on {{date}} ({{amount}}). Mark it paid once you pay.", { name: item.name, date: item.nextRenewal, amount: noticePrice(item) })
          : t("{{name}} was due on {{date}}. Mark it paid once you pay.", { name: item.name, date: item.nextRenewal })
        : t("{{name}} renewed on {{date}} for {{amount}}. Was it charged?", { name: item.name, date: item.nextRenewal, amount: noticePrice(item) });
      await createNotification({ type: "warning", message, targetType: "subscription", targetId: item.id });
      await db.runAsync("UPDATE subscriptions SET notified_due = ? WHERE id = ?", [item.nextRenewal, item.id]);
      if (!bill) notices.push({ subscriptionId: item.id, kind: "due", message });
    }
    if (trialEndingSoon(item, today) && row.notified_trial !== item.trialEnd) {
      const message = t("The {{name}} trial ends on {{date}}. Cancel it before then if you do not want to pay {{amount}}.", { name: item.name, date: item.trialEnd, amount: noticePrice(item) });
      await createNotification({ type: "warning", message, targetType: "subscription", targetId: item.id });
      await db.runAsync("UPDATE subscriptions SET notified_trial = ? WHERE id = ?", [item.trialEnd, item.id]);
      notices.push({ subscriptionId: item.id, kind: "trial", message });
    }
  }
  return notices;
}

// ---------------------------------------------------------------------------
// Estimated rates: typed by the user (fetched ones: exchangeRateRepository)
// ---------------------------------------------------------------------------

export const SUBSCRIPTION_RATES_SETTING = "subscriptionRates";

/** VND per unit of each currency, as the user set them. */
export async function getSubscriptionRates(): Promise<Rates> {
  try {
    const value = JSON.parse((await getSetting(SUBSCRIPTION_RATES_SETTING)) ?? "{}") as Record<string, unknown>;
    return Object.fromEntries(Object.entries(value).filter((entry): entry is [string, number] => typeof entry[1] === "number" && entry[1] > 0));
  } catch {
    return {};
  }
}

/** Sets (or, with 0, clears) the estimated rate of one currency. */
/** The rates estimates use: the user's own where typed, else the fetched ones (exchangeRateRepository). */
export async function getEffectiveRates(): Promise<Rates> {
  return effectiveRates(await getSubscriptionRates(), await getFetchedRates());
}

export async function saveSubscriptionRate(currency: string, rate: number) {
  const rates = await getSubscriptionRates();
  if (rate > 0) rates[currency] = rate;
  else delete rates[currency];
  await setSetting(SUBSCRIPTION_RATES_SETTING, JSON.stringify(rates));
  return rates;
}

// ---------------------------------------------------------------------------
// Sharing
// ---------------------------------------------------------------------------

type DbMember = { id: number; uid: string; subscription_uid: string; counterparty_uid: string; share: number | null; created_at: string; updated_at: string; deleted_at: string | null };

function memberFromDb(row: DbMember): SubscriptionMember {
  return { id: row.id, uid: row.uid, subscriptionUid: row.subscription_uid, counterpartyUid: row.counterparty_uid, share: row.share === null ? null : Math.round(row.share), createdAt: row.created_at };
}

/** Live members of every subscription. */
export async function listSubscriptionMembers(): Promise<SubscriptionMember[]> {
  const db = await database();
  return (await db.getAllAsync<DbMember>("SELECT * FROM subscription_members WHERE deleted_at IS NULL ORDER BY id")).map(memberFromDb);
}

/** A member's part of a renewal, made into a debt (which renewal: the payment's uid). */
export type ShareDebt = { paymentUid: string; memberUid: string; debtUid: string };

export async function listShareDebts(): Promise<ShareDebt[]> {
  const db = await database();
  const rows = await db.getAllAsync<{ payment_uid: string; member_uid: string; debt_uid: string }>("SELECT payment_uid, member_uid, debt_uid FROM subscription_share_debts ORDER BY id");
  return rows.map((row) => ({ paymentUid: row.payment_uid, memberUid: row.member_uid, debtUid: row.debt_uid }));
}

export type MemberDraft = { counterpartyUid: string; share: number | null };

/**
 * Sets who shares a subscription and whether their parts become debts. A person kept keeps their
 * row (and the debts made for them); one taken out goes to Trash; a new one only counts for
 * renewals paid from now on. Set amounts above the price are refused.
 */
export async function saveSubscriptionMembers(subscriptionId: number, members: MemberDraft[], autoDebts: boolean) {
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const saved = await getInside(db, subscriptionId);
    if (!saved) throw new Error("subscription not found");
    const unique = members.filter((member, index) => member.counterpartyUid && members.findIndex((other) => other.counterpartyUid === member.counterpartyUid) === index);
    const shares = unique.map((member, index) => ({ uid: String(index), counterpartyUid: member.counterpartyUid, share: member.share === null ? null : Math.max(0, Math.round(member.share)) }));
    // Set amounts are VND: checked against the price in VND (a foreign plan with no forecast is not checked).
    const price = forecastVnd(saved, await getEffectiveRates());
    if (price !== null && !splitShares(price, shares).valid) throw new Error(t("The set amounts are more than the price."));
    const current = (await db.getAllAsync<DbMember>("SELECT * FROM subscription_members WHERE subscription_uid = ? AND deleted_at IS NULL", [saved.uid])).map(memberFromDb);
    for (const member of current) {
      if (!shares.some((item) => item.counterpartyUid === member.counterpartyUid)) {
        await db.runAsync("UPDATE subscription_members SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, member.id]);
      }
    }
    for (const item of shares) {
      const here = current.find((member) => member.counterpartyUid === item.counterpartyUid);
      if (here) await db.runAsync("UPDATE subscription_members SET share = ?, updated_at = ? WHERE id = ?", [item.share, now, here.id]);
      else
        await db.runAsync(
          "INSERT INTO subscription_members (uid, subscription_uid, counterparty_uid, share, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, NULL)",
          [makeUid("submem"), saved.uid, item.counterpartyUid, item.share, now, now]
        );
    }
    await db.runAsync("UPDATE subscriptions SET auto_debts = ?, updated_at = ? WHERE id = ?", [autoDebts ? 1 : 0, now, subscriptionId]);
  });
}

/** What merging two people did to subscription members, for Undo. */
export type MembersMoved = { moved: number[]; merged: { removedId: number; keptId: number; keptShareBefore: number | null }[] };

/**
 * Merging two people: the merged person's places in shared subscriptions go to the person kept.
 * Where the kept person already shares the same plan, the two rows become one: two even parts stay
 * one even part, two set amounts are added, and a set amount with an even part becomes a set amount
 * of both (the even part at the plan's price now; for another currency the set amount alone).
 */
export async function moveSubscriptionMembersInside(db: Db, fromUid: string, intoUid: string, now: string): Promise<MembersMoved> {
  const result: MembersMoved = { moved: [], merged: [] };
  const rows = (await db.getAllAsync<DbMember>("SELECT * FROM subscription_members WHERE counterparty_uid = ? AND deleted_at IS NULL ORDER BY id", [fromUid])).map(memberFromDb);
  for (const member of rows) {
    const kept = await db.getFirstAsync<DbMember>("SELECT * FROM subscription_members WHERE subscription_uid = ? AND counterparty_uid = ? AND deleted_at IS NULL", [member.subscriptionUid, intoUid]);
    if (!kept) {
      await db.runAsync("UPDATE subscription_members SET counterparty_uid = ?, updated_at = ? WHERE id = ?", [intoUid, now, member.id]);
      result.moved.push(member.id);
      continue;
    }
    const keptShare = kept.share === null ? null : Math.round(kept.share);
    let share: number | null = null;
    if (keptShare !== null || member.share !== null) {
      const fixed = (keptShare ?? 0) + (member.share ?? 0);
      // The even part one of them paid, at the plan's price now (VND plans only).
      let even = 0;
      if (keptShare === null || member.share === null) {
        const plan = await db.getFirstAsync<{ amount: number; currency: string }>("SELECT amount, currency FROM subscriptions WHERE uid = ?", [member.subscriptionUid]);
        if (plan && (plan.currency || "VND") === "VND") {
          const everyone = (await db.getAllAsync<DbMember>("SELECT * FROM subscription_members WHERE subscription_uid = ? AND deleted_at IS NULL ORDER BY id", [member.subscriptionUid])).map(memberFromDb);
          const evenRow = keptShare === null ? memberFromDb(kept) : member;
          even = splitShares(plan.amount, everyone).shares.find((item) => item.memberUid === evenRow.uid)?.amount ?? 0;
        }
      }
      share = fixed + even;
    }
    await db.runAsync("UPDATE subscription_members SET share = ?, updated_at = ? WHERE id = ?", [share, now, kept.id]);
    await db.runAsync("UPDATE subscription_members SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, member.id]);
    result.merged.push({ removedId: member.id, keptId: kept.id, keptShareBefore: keptShare });
  }
  return result;
}

/** "Netflix, month 12/2026": the note of a member's debt for one renewal. */
function shareNote(subscription: Pick<Subscription, "name" | "cycleUnit">, dueDate: string) {
  const period = periodOf(subscription, dueDate);
  if (period.kind === "month") return t("{{name}}, month {{period}}", { name: subscription.name, period: period.text });
  if (period.kind === "year") return t("{{name}}, year {{period}}", { name: subscription.name, period: period.text });
  return t("{{name}}, {{period}}", { name: subscription.name, period: period.text });
}

/**
 * Each member's part of a paid renewal as a debt they owe me ("pay later", so no ledger row: the
 * money already left with the renewal; their payment back is income in the subscription's category).
 * Only members who were there when it was paid, only once per member and renewal, and nothing when
 * the subscription's auto debts are off. Returns the new debts' ids.
 */
async function shareDebtsInside(db: Db, subscription: Subscription, payment: { uid: string; amount: number; dueDate: string; date: string }, now: string) {
  if (!subscription.autoDebts) return [];
  const members = (await db.getAllAsync<DbMember>("SELECT * FROM subscription_members WHERE subscription_uid = ? AND deleted_at IS NULL ORDER BY id", [subscription.uid])).map(memberFromDb);
  if (members.length === 0) return [];
  const { shares } = splitShares(payment.amount, members);
  const ids: number[] = [];
  for (const share of shares) {
    if (share.amount <= 0) continue;
    const person = await db.getFirstAsync<{ id: number }>("SELECT id FROM counterparties WHERE uid = ? AND deleted_at IS NULL", [share.counterpartyUid]);
    if (!person) continue;
    const done = await db.getFirstAsync<{ id: number }>("SELECT id FROM subscription_share_debts WHERE payment_uid = ? AND member_uid = ?", [payment.uid, share.memberUid]);
    if (done) continue;
    const debtId = await insertDebtInside(db, {
      counterpartyId: person.id,
      direction: "they_owe_me",
      kind: "deferred",
      principal: share.amount,
      category: subscription.category || "Subscriptions",
      account: null,
      date: payment.date,
      dueDate: "",
      note: shareNote(subscription, payment.dueDate),
      now
    });
    const debt = await db.getFirstAsync<{ uid: string }>("SELECT uid FROM debts WHERE id = ?", [debtId]);
    await db.runAsync("INSERT INTO subscription_share_debts (payment_uid, member_uid, debt_uid, created_at) VALUES (?, ?, ?, ?)", [payment.uid, share.memberUid, debt?.uid ?? "", now]);
    ids.push(debtId);
  }
  return ids;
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

export type SubscriptionMemberRecord = Omit<SubscriptionMember, "id"> & { updatedAt: string; deletedAt: string | null };
export type ShareDebtRecord = ShareDebt & { uid: string };

export async function allSubscriptionMembersForExport(): Promise<SubscriptionMemberRecord[]> {
  const db = await database();
  const rows = await db.getAllAsync<DbMember>("SELECT * FROM subscription_members ORDER BY id");
  return rows.map((row) => {
    const { id: _id, ...item } = memberFromDb(row);
    return { ...item, updatedAt: row.updated_at, deletedAt: row.deleted_at };
  });
}

/** Share links as backup records; their uid is "<payment>|<member>" (one per member and renewal). */
export async function allShareDebtsForExport(): Promise<ShareDebtRecord[]> {
  return (await listShareDebts()).map((item) => ({ ...item, uid: `${item.paymentUid}|${item.memberUid}` }));
}

/** Members and share links from a backup (links are only added, never changed). */
export async function importSubscriptionSharingInside(db: Db, members: SubscriptionMemberRecord[], shares: ShareDebtRecord[], replace = false) {
  for (const item of members) {
    if (!item.uid || !item.subscriptionUid || !item.counterpartyUid) continue;
    await db.runAsync(
      `INSERT INTO subscription_members (uid, subscription_uid, counterparty_uid, share, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(uid) DO UPDATE SET counterparty_uid = excluded.counterparty_uid, share = excluded.share, updated_at = excluded.updated_at, deleted_at = excluded.deleted_at
       ${replace ? "" : "WHERE excluded.updated_at > subscription_members.updated_at"}`,
      [item.uid, item.subscriptionUid, item.counterpartyUid, item.share === null || item.share === undefined ? null : Math.round(item.share), item.createdAt, item.updatedAt || item.createdAt, item.deletedAt]
    );
  }
  for (const item of shares) {
    if (!item.paymentUid || !item.memberUid) continue;
    await db.runAsync("INSERT OR IGNORE INTO subscription_share_debts (payment_uid, member_uid, debt_uid, created_at) VALUES (?, ?, ?, ?)", [
      item.paymentUid,
      item.memberUid,
      item.debtUid,
      new Date().toISOString()
    ]);
  }
}

/** Writes subscriptions from a backup, by uid; one here with a newer change stays unless `replace`. */
export async function importSubscriptionsInside(db: Db, records: SubscriptionRecord[], payments: SubscriptionPaymentRecord[], replace = false) {
  for (const item of records) {
    if (!item.uid || !item.name || !isDate(item.nextRenewal)) continue;
    await db.runAsync(
      `INSERT INTO subscriptions
         (uid, name, amount, cycle_count, cycle_unit, anchor_date, next_renewal, account, category, note, start_date, status, trial_end, end_date, auto_debts, currency, merchant_keywords, manage_url, icon_slug,
          kind, remind_days, remind_time, record_on_paid, paid_unconfirmed, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(uid) DO UPDATE SET auto_debts = excluded.auto_debts, kind = excluded.kind, remind_days = excluded.remind_days, remind_time = excluded.remind_time,
         record_on_paid = excluded.record_on_paid, paid_unconfirmed = excluded.paid_unconfirmed, currency = excluded.currency, merchant_keywords = excluded.merchant_keywords, manage_url = excluded.manage_url, icon_slug = excluded.icon_slug,
         name = excluded.name, amount = excluded.amount, cycle_count = excluded.cycle_count, cycle_unit = excluded.cycle_unit,
         anchor_date = excluded.anchor_date, next_renewal = excluded.next_renewal, account = excluded.account, category = excluded.category,
         note = excluded.note, start_date = excluded.start_date, status = excluded.status, trial_end = excluded.trial_end,
         end_date = excluded.end_date, updated_at = excluded.updated_at, deleted_at = excluded.deleted_at
       ${replace ? "" : "WHERE excluded.updated_at > subscriptions.updated_at"}`,
      [
        item.uid,
        item.name,
        roundPrice(item.amount, item.currency || "VND"),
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
        item.autoDebts === false ? 0 : 1,
        item.currency || "VND",
        (item.merchantKeywords ?? []).join(", "),
        // Older backups have none; a link that is not http(s) is not kept.
        (() => {
          const link = normalizeManageUrl(typeof item.manageUrl === "string" ? item.manageUrl : "");
          return link.ok ? link.url : "";
        })(),
        cleanIconSlug(typeof item.iconSlug === "string" ? item.iconSlug : ""),
        // Older backups have no bills: a subscription, reminded with the defaults.
        item.kind === "bill" ? "bill" : "subscription",
        cleanRemindDays(item.remindDays),
        cleanRemindTime(item.remindTime),
        item.recordOnPaid === true ? 1 : 0,
        isDate(item.paidUnconfirmed ?? "") ? (item.paidUnconfirmed as string) : "",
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
      `INSERT INTO subscription_payments (uid, subscription_uid, due_date, transaction_uid, amount, linked, currency, original_amount, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(uid) DO UPDATE SET transaction_uid = excluded.transaction_uid, amount = excluded.amount, linked = excluded.linked,
         updated_at = excluded.updated_at, deleted_at = excluded.deleted_at
       ${replace ? "" : "WHERE excluded.updated_at > subscription_payments.updated_at"}`,
      [
        item.uid,
        item.subscriptionUid,
        item.dueDate,
        item.transactionUid,
        Math.round(item.amount),
        item.linked === "auto" ? "auto" : "manual",
        item.currency || "VND",
        item.originalAmount ?? null,
        item.createdAt,
        item.updatedAt || item.createdAt,
        item.deletedAt
      ]
    );
  }
}

export async function importSubscriptions(
  records: SubscriptionRecord[],
  payments: SubscriptionPaymentRecord[],
  members: SubscriptionMemberRecord[] = [],
  shares: ShareDebtRecord[] = []
) {
  const db = await database();
  await db.withTransactionAsync(async () => {
    await importSubscriptionsInside(db, records, payments);
    await importSubscriptionSharingInside(db, members, shares);
  });
}
