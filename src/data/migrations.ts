import type { SQLiteDatabase } from "expo-sqlite";
import { addCycleToCsvDate, csvDateToKeyLocal, daysBetweenCsvDates, pickerDateToCsvDate } from "../shared/date";
import { formatVnd } from "../shared/format";
import { writePreMigrationBackup } from "./nativeBackup";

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

  // A fresh install has nothing to protect: just stamp the version.
  if (dataRows === 0) {
    await db.execAsync(`PRAGMA user_version = ${target}`);
    return;
  }

  // Throws if the file cannot be written; then no migration runs this launch.
  const backup = await writePreMigrationBackup(current, target);

  const lines: string[] = [];
  for (const migration of pending) {
    await db.withTransactionAsync(async () => {
      lines.push(...(await migration.run(db)));
      await db.execAsync(`PRAGMA user_version = ${migration.version}`);
    });
  }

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
    lines.push(`Moved ${trashed.length} duplicate recurring row${trashed.length === 1 ? "" : "s"} to Trash (total ${formatVnd(total)}).`);
  }
  if (reviewCount > 0) {
    lines.push(`Kept both copies of ${reviewCount} repeated row${reviewCount === 1 ? "" : "s"} you had edited. Choose which to keep in Review old data.`);
  }
  if (rules.length > 0) {
    lines.push("Recurring rules now add each row on its day. Upcoming ones show as planned in Planning.");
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
