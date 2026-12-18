import type { SQLiteDatabase } from "expo-sqlite";
import { addCycleToCsvDate, csvDateToKeyLocal, daysBetweenCsvDates, pickerDateToCsvDate } from "../shared/date";
import { formatVnd } from "../shared/format";
import { writePreMigrationBackup } from "./nativeBackup";
import { t } from "../i18n";

/**
 * Data migrations, run once each, in order, keyed by SQLite's `PRAGMA user_version`.
 *
 * Rules (the data is the user's real money):
 * - A full native CSV is written before any migration touches existing data. If it
 *   cannot be written, nothing is migrated.
 * - Each migration runs in one transaction together with its user_version bump, so it
 *   either fully happens or not at all, and never runs twice.
 * - Rows are only ever soft deleted (moved to Trash), never removed.
 * - When old data is ambiguous the migration does not guess: it leaves the rows alone
 *   and files a review item the user settles on the "Review old data" screen.
 */

type Migration = {
  version: number;
  name: string;
  /** Returns human-readable lines for the summary shown after the migration. */
  run: (db: SQLiteDatabase) => Promise<string[]>;
};

export type MigrationReport = {
  fromVersion: number;
  toVersion: number;
  backupUri: string | null;
  backupFilename: string | null;
  lines: string[];
  createdAt: string;
};

export const MIGRATION_REPORT_SETTING = "migration_report_pending";

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: "Recurring rules only generate due rows",
    run: async (db) => migrateRecurringDuplicates(db)
  },
  {
    version: 2,
    name: "Debt model: cash and pay-later debts, one ledger row per payment",
    run: async (db) => migrateDebtModel(db)
  }
];

export const LATEST_DB_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

export async function runPendingMigrations(db: SQLiteDatabase) {
  const current = (await db.getFirstAsync<{ user_version: number }>("PRAGMA user_version"))?.user_version ?? 0;
  const pending = MIGRATIONS.filter((migration) => migration.version > current).sort((a, b) => a.version - b.version);
  if (pending.length === 0) return;

  const target = pending[pending.length - 1].version;
  const dataRows =
    (await db.getFirstAsync<{ total: number }>(
      "SELECT (SELECT COUNT(*) FROM transactions) + (SELECT COUNT(*) FROM debts) + (SELECT COUNT(*) FROM recurring_rules) AS total"
    ))?.total ?? 0;

  // Nothing to protect on an empty database (a fresh install): migrate without a backup.
  // Migrations still run, because an emptied old database still has the old table layout.
  // Throws if the file cannot be written; then no migration runs this launch.
  const backup = dataRows > 0 ? await writePreMigrationBackup(db, current, target) : null;

  // Rebuilding a table (drop + rename) must not trip foreign key checks. The pragma has no
  // effect inside a transaction, so it is switched around the whole run and put back.
  const foreignKeys = (await db.getFirstAsync<{ foreign_keys: number }>("PRAGMA foreign_keys"))?.foreign_keys ?? 0;
  if (foreignKeys) await db.execAsync("PRAGMA foreign_keys = OFF");
  const lines: string[] = [];
  try {
    for (const migration of pending) {
      await db.withTransactionAsync(async () => {
        lines.push(...(await migration.run(db)));
        await db.execAsync(`PRAGMA user_version = ${migration.version}`);
      });
    }
  } finally {
    if (foreignKeys) await db.execAsync("PRAGMA foreign_keys = ON");
  }

  if (!backup) return;
  const report: MigrationReport = {
    fromVersion: current,
    toVersion: target,
    backupUri: backup.uri,
    backupFilename: backup.filename,
    lines,
    createdAt: new Date().toISOString()
  };
  await db.runAsync(
    `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [MIGRATION_REPORT_SETTING, JSON.stringify(report), report.createdAt]
  );
}

type RuleRow = {
  id: number;
  note: string;
  amount: number;
  category: string;
  report_group: string;
  account: string;
  start_date: string;
  frequency: "weekly" | "monthly" | "yearly";
  created_at: string;
};

type RecurringTxRow = {
  id: number;
  amount: number;
  report_group: string;
  date: string;
  created_at: string;
  updated_at: string;
};

/** Rows inserted together with the rule (the old "repeat N times" batch) are created within this window of it. */
const BATCH_WINDOW_MS = 2 * 60 * 1000;
/** Old month arithmetic could drift a cycle date by up to 3 days (31/01 -> 03/03). */
const PAIR_WINDOW_DAYS = 3;

/**
 * Before this version, "Repeat" inserted every future row up front AND created a rule
 * that generated the same rows again when they came due, so past months doubled.
 *
 * - Future rows from the up-front batch that were never edited go to Trash; the rule now
 *   creates them on their day. Edited ones are kept and linked, so the rule skips that date.
 * - A past rule-made row that duplicates an up-front row goes to Trash, unless the user
 *   edited it: then both are kept and filed for review.
 * - Everything kept is linked to its rule.
 */
async function migrateRecurringDuplicates(db: SQLiteDatabase) {
  const now = new Date().toISOString();
  const today = pickerDateToCsvDate(new Date());
  const todayKey = csvDateToKeyLocal(today);
  const rules = await db.getAllAsync<RuleRow>(
    `SELECT id, note, amount, category, report_group, account, start_date, frequency, created_at
     FROM recurring_rules
     WHERE deleted_at IS NULL
     ORDER BY created_at ASC, id ASC`
  );

  const claimed = new Set<number>();
  const trashed: Array<{ id: number; amount: number }> = [];
  let reviewCount = 0;
  let linkedCount = 0;

  const trash = async (row: RecurringTxRow) => {
    await db.runAsync("UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL", [now, now, row.id]);
    trashed.push({ id: row.id, amount: row.amount });
  };
  const link = async (row: RecurringTxRow, ruleId: number) => {
    // Linking is bookkeeping, not an edit: updated_at is left alone.
    await db.runAsync("UPDATE transactions SET recurring_rule_id = ? WHERE id = ?", [ruleId, row.id]);
    linkedCount += 1;
  };

  for (const rule of rules) {
    const ruleCreated = Date.parse(rule.created_at);
    const rows = await db.getAllAsync<RecurringTxRow>(
      `SELECT id, amount, report_group, date, created_at, updated_at
       FROM transactions
       WHERE deleted_at IS NULL
         AND recurring_rule_id IS NULL
         AND debt_id IS NULL
         AND note = ?
         AND category = ?
         AND account = ?
         AND ((amount < 0 AND ? < 0) OR (amount >= 0 AND ? >= 0))`,
      [rule.note, rule.category, rule.account, rule.amount, rule.amount]
    );

    const batch: RecurringTxRow[] = [];
    const generated: RecurringTxRow[] = [];
    for (const row of rows) {
      if (claimed.has(row.id)) continue;
      const created = Date.parse(row.created_at);
      if (Number.isFinite(created) && Math.abs(created - ruleCreated) <= BATCH_WINDOW_MS) {
        batch.push(row);
      } else if (
        Number.isFinite(created) &&
        created > ruleCreated &&
        row.amount === rule.amount &&
        row.report_group === rule.report_group &&
        isOnCycle(rule, row.date)
      ) {
        generated.push(row);
      }
    }

    const matchesRule = (row: RecurringTxRow) => row.amount === rule.amount && row.report_group === rule.report_group;
    const untouched = (row: RecurringTxRow) => row.updated_at === row.created_at;

    // 1. Future rows from the up-front batch.
    for (const row of batch) {
      if (csvDateToKeyLocal(row.date) <= todayKey) continue;
      claimed.add(row.id);
      if (untouched(row) && matchesRule(row)) await trash(row);
      else await link(row, rule.id);
    }

    // 2. Past duplicates: a rule-made row next to an up-front row of the same cycle.
    const pastBatch = batch.filter((row) => !claimed.has(row.id));
    for (const made of [...generated].sort((a, b) => csvDateToKeyLocal(a.date).localeCompare(csvDateToKeyLocal(b.date)))) {
      const partner = pastBatch
        .filter((row) => !claimed.has(row.id) && Math.abs(daysBetweenCsvDates(row.date, made.date)) <= PAIR_WINDOW_DAYS)
        .sort((a, b) => Math.abs(daysBetweenCsvDates(a.date, made.date)) - Math.abs(daysBetweenCsvDates(b.date, made.date)))[0];
      claimed.add(made.id);
      if (!partner) {
        await link(made, rule.id);
        continue;
      }
      claimed.add(partner.id);
      if (untouched(made)) {
        await trash(made);
        await link(partner, rule.id);
      } else {
        // The up-front copy is linked now so the rule can never add this date a third time
        // while the user has not decided yet.
        await link(partner, rule.id);
        await db.runAsync(
          "INSERT INTO legacy_review_items (kind, payload, created_at, resolved_at, resolution) VALUES (?, ?, ?, NULL, NULL)",
          ["recurring_duplicate", JSON.stringify({ ruleId: rule.id, keepIds: [partner.id, made.id], suggestedTrashId: made.id }), now]
        );
        reviewCount += 1;
      }
    }

    // 3. Whatever is left of the batch is a real past occurrence.
    for (const row of pastBatch) {
      if (claimed.has(row.id)) continue;
      claimed.add(row.id);
      await link(row, rule.id);
    }
  }

  const lines: string[] = [];
  if (trashed.length > 0) {
    const total = trashed.reduce((sum, row) => sum + Math.abs(row.amount), 0);
    lines.push(t("Moved {{count}} duplicate recurring rows to Trash (total {{total}}).", { count: trashed.length, total: formatVnd(total) }));
  }
  if (reviewCount > 0) {
    lines.push(t("Kept both copies of {{count}} repeated rows you had edited. Choose which to keep in Review old data.", { count: reviewCount }));
  }
  if (rules.length > 0) {
    lines.push(t("Recurring rules now add each row on its day. Upcoming ones show as planned in Planning."));
  }
  void linkedCount;
  return lines;
}

/** True when `date` is within a few days of one of the rule's cycle dates (old month math drifted). */
function isOnCycle(rule: RuleRow, date: string) {
  const target = csvDateToKeyLocal(date);
  for (let index = 0; index < 600; index += 1) {
    const occurrence = addCycleToCsvDate(rule.start_date, rule.frequency, index);
    const diff = Math.abs(daysBetweenCsvDates(occurrence, date));
    if (diff <= PAIR_WINDOW_DAYS) return true;
    if (csvDateToKeyLocal(occurrence) > target) return false;
  }
  return false;
}

// ---------------------------------------------------------------------------
// v2: debt model
// ---------------------------------------------------------------------------

/** Table layout of the debt rework. schema.ts creates the same tables on a fresh install. */
export const DEBTS_TABLE_SQL = (name: string) => `
  CREATE TABLE ${name} (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uid TEXT NOT NULL UNIQUE,
    counterparty_id INTEGER NOT NULL,
    direction TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'cash',
    principal REAL NOT NULL,
    category TEXT,
    account TEXT,
    date TEXT NOT NULL,
    due_date TEXT NOT NULL DEFAULT '',
    note TEXT NOT NULL DEFAULT '',
    amount_uncertain INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    FOREIGN KEY(counterparty_id) REFERENCES counterparties(id)
  )`;

export const DEBT_PAYMENTS_TABLE_SQL = (name: string) => `
  CREATE TABLE ${name} (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uid TEXT NOT NULL UNIQUE,
    debt_id INTEGER NOT NULL,
    amount REAL NOT NULL,
    date TEXT NOT NULL,
    account TEXT NOT NULL DEFAULT 'Cash',
    note TEXT NOT NULL DEFAULT '',
    legacy INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,
    FOREIGN KEY(debt_id) REFERENCES debts(id)
  )`;

/**
 * Old layout: debts had status/currency/principal_amount/start_date and 4 debt report
 * groups; a payment pointed at its ledger row (transaction_id) and could skip the ledger
 * (record_cash_flow = 0).
 *
 * New layout:
 * - Every old debt becomes "cash" (money changed hands; its "debt" ledger row is kept).
 *   Whether that is true is asked per debt on the Review old data screen.
 * - The ledger row points at its payment (transactions.debt_payment_id); debt_id is kept
 *   only on the row that opened a cash debt.
 * - Old payments that never had a ledger row are kept and marked legacy.
 * - The 4 debt report groups become "debt" with a signed amount.
 * - Undo entries saved in the old layout are retired (they could not be restored safely).
 */
async function migrateDebtModel(db: SQLiteDatabase) {
  const now = new Date().toISOString();
  const debtColumns = (await db.getAllAsync<{ name: string }>("PRAGMA table_info(debts)")).map((column) => column.name);
  if (debtColumns.includes("kind")) return [];

  await db.execAsync(DEBTS_TABLE_SQL("debts_v2"));
  await db.execAsync(`
    INSERT INTO debts_v2 (id, uid, counterparty_id, direction, kind, principal, category, account, date, due_date, note, created_at, updated_at, deleted_at)
    SELECT
      d.id, d.uid, d.counterparty_id,
      CASE d.direction WHEN 'lent' THEN 'they_owe_me' ELSE 'i_owe_them' END,
      'cash',
      d.principal_amount,
      NULL,
      COALESCE((
        SELECT t.account FROM transactions t
        WHERE t.debt_id = d.id AND t.report_group IN ('loan_out', 'borrowed')
        ORDER BY t.deleted_at IS NULL DESC, t.id
        LIMIT 1
      ), 'Cash'),
      d.start_date, d.due_date, d.note, d.created_at, d.updated_at, d.deleted_at
    FROM debts d`);

  await db.execAsync(DEBT_PAYMENTS_TABLE_SQL("debt_payments_v2"));
  await db.execAsync(`
    INSERT INTO debt_payments_v2 (id, uid, debt_id, amount, date, account, note, legacy, created_at, updated_at, deleted_at)
    SELECT
      p.id, p.uid, p.debt_id, ABS(p.amount), p.date, p.account, p.note,
      CASE WHEN p.record_cash_flow = 1 AND p.transaction_id IS NOT NULL
             AND EXISTS (SELECT 1 FROM transactions t WHERE t.id = p.transaction_id)
           THEN 0 ELSE 1 END,
      p.created_at, p.updated_at, p.deleted_at
    FROM debt_payments p`);

  // One-way link: the ledger row names its payment. Only links the old code itself
  // honoured (payment.transaction_id) are carried over.
  await db.execAsync(`
    UPDATE transactions SET debt_payment_id = NULL WHERE debt_payment_id IS NOT NULL;
    UPDATE transactions
    SET debt_payment_id = (
      SELECT p.id FROM debt_payments p
      WHERE p.transaction_id = transactions.id AND p.record_cash_flow = 1
      ORDER BY p.id LIMIT 1
    )
    WHERE id IN (SELECT transaction_id FROM debt_payments WHERE transaction_id IS NOT NULL AND record_cash_flow = 1);
    UPDATE transactions SET debt_id = NULL WHERE debt_payment_id IS NOT NULL;
  `);

  // Four debt groups -> "debt", amount signed by money direction (updated_at untouched:
  // this is how the row was always shown, now also how it is stored).
  const legacyGroups = await db.getFirstAsync<{ total: number }>(
    "SELECT COUNT(*) AS total FROM transactions WHERE report_group IN ('loan_out', 'loan_repayment', 'borrowed', 'debt_payment')"
  );
  await db.execAsync(`
    UPDATE transactions SET amount = -ABS(amount) WHERE report_group IN ('loan_out', 'debt_payment');
    UPDATE transactions SET amount = ABS(amount) WHERE report_group IN ('borrowed', 'loan_repayment');
    UPDATE transactions SET report_group = 'debt' WHERE report_group IN ('loan_out', 'loan_repayment', 'borrowed', 'debt_payment');
    UPDATE category_meta SET default_report_group = 'debt' WHERE default_report_group IN ('loan_out', 'loan_repayment', 'borrowed', 'debt_payment');
    UPDATE recurring_rules SET report_group = 'debt' WHERE report_group IN ('loan_out', 'loan_repayment', 'borrowed', 'debt_payment');
  `);

  await db.execAsync(`
    DROP TABLE debt_payments;
    DROP TABLE debts;
    ALTER TABLE debts_v2 RENAME TO debts;
    ALTER TABLE debt_payments_v2 RENAME TO debt_payments;
    CREATE INDEX IF NOT EXISTS idx_debts_counterparty ON debts(counterparty_id);
    CREATE INDEX IF NOT EXISTS idx_debt_payments_debt ON debt_payments(debt_id, deleted_at);
  `);

  // Ask about every old debt that still exists.
  const debts = await db.getAllAsync<{ id: number }>("SELECT id FROM debts WHERE deleted_at IS NULL ORDER BY id");
  for (const debt of debts) {
    await db.runAsync(
      "INSERT INTO legacy_review_items (kind, payload, created_at, resolved_at, resolution) VALUES ('legacy_debt', ?, ?, NULL, NULL)",
      [JSON.stringify({ debtId: debt.id }), now]
    );
  }
  const legacyPayments = await db.getFirstAsync<{ total: number }>(
    "SELECT COUNT(*) AS total FROM debt_payments WHERE legacy = 1 AND deleted_at IS NULL"
  );
  await db.runAsync("UPDATE undo_items SET undone_at = ? WHERE undone_at IS NULL", [now]);

  const lines: string[] = [];
  if (debts.length > 0) {
    lines.push(
      t('Debts now have two kinds: money that went through your account, and "pay later" (each payment is a real expense or income). {{count}} old debts were kept as money that went through your account: confirm each one in Review old data.', { count: debts.length })
    );
  }
  if ((legacyPayments?.total ?? 0) > 0) {
    lines.push(t('{{count}} old debt payments had no ledger row. They are kept and marked "legacy".', { count: legacyPayments?.total ?? 0 }));
  }
  if ((legacyGroups?.total ?? 0) > 0) {
    lines.push(t("{{count}} debt rows in the ledger now show under Debt cashflow, not income or expense.", { count: legacyGroups?.total ?? 0 }));
  }
  lines.push(t("Older Undo entries were cleared because they were saved in the old format."));
  return lines;
}
