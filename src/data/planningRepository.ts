import { linksByAccountInside } from "./accountLinkRepository";
import {
  AccountBalance,
  BackupSnapshot,
  BudgetLimit,
  BudgetStatus,
  DebtReminder,
  RecurringRule,
  RecurrenceDraft,
  TransactionInput,
  UpcomingRecurringRow
} from "../domain/types";
import { addDaysToCsvDate, csvDateToKeyLocal, nextOccurrenceAfter } from "../shared/date";
import { database } from "./database";
import { todayCsvDate } from "./transactionsRepository";
import { t } from "../i18n";
import { hasAccountNumber, readBankId, readKind, readStatus } from "../domain/accounts";
import { readReceiving, StoredReceiving } from "../domain/receiving";

type DbBudget = {
  id: number;
  category: string;
  month: string;
  limit_amount: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

const TX_DATE_KEY = "substr(transactions.date, 7, 4) || '-' || substr(transactions.date, 4, 2) || '-' || substr(transactions.date, 1, 2)";

type DbAccount = {
  id: number;
  name: string;
  opening_balance: number;
  current_balance: number | null;
  upcoming_amount: number | null;
  upcoming_count: number | null;
  transaction_count: number;
  kind: string | null;
  issuer: string | null;
  bank_id: string | null;
  account_number: string | null;
  last4: string | null;
  expiry: string | null;
  status: string | null;
  needs_review?: number | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
} & StoredReceiving;

type DbRecurringRule = {
  id: number;
  uid: string;
  note: string;
  amount: number;
  category: string;
  report_group: RecurringRule["reportGroup"];
  account: string;
  currency: string;
  start_date: string;
  next_date: string;
  frequency: RecurringRule["frequency"];
  active: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type DbBackup = {
  id: number;
  filename: string;
  uri: string;
  record_count: number;
  created_at: string;
  deleted_at: string | null;
};

export async function listBudgetStatuses(month = monthKey(todayCsvDate())): Promise<BudgetStatus[]> {
  const db = await database();
  const rows = await db.getAllAsync<
    DbBudget & {
      spent_amount: number | null;
    }
  >(
    `SELECT
       budget_limits.*,
       COALESCE((
         SELECT SUM(ABS(transactions.amount))
         FROM transactions
         WHERE transactions.deleted_at IS NULL
           AND transactions.amount < 0
           AND transactions.category = budget_limits.category
           AND substr(transactions.date, 7, 4) || '-' || substr(transactions.date, 4, 2) = budget_limits.month
           AND transactions.report_group = 'expense'
           AND transactions.exclude_report = 0
           AND transactions.transfer_id IS NULL
       ), 0) AS spent_amount
     FROM budget_limits
     WHERE budget_limits.deleted_at IS NULL
       AND budget_limits.month = ?
     ORDER BY spent_amount DESC, budget_limits.category COLLATE NOCASE`,
    [month]
  );
  return rows.map((row) => {
    const spentAmount = row.spent_amount ?? 0;
    return {
      ...budgetFromDb(row),
      spentAmount,
      remainingAmount: row.limit_amount - spentAmount,
      usageRatio: row.limit_amount > 0 ? spentAmount / row.limit_amount : 0
    };
  });
}

export async function saveBudgetLimit(category: string, month: string, limitAmount: number) {
  const db = await database();
  const now = new Date().toISOString();
  const cleanCategory = category.trim();
  if (!cleanCategory) throw new Error(t("Budget category is required."));
  if (!month || month === "all") throw new Error(t("Budget month is required."));
  if (!Number.isFinite(limitAmount) || limitAmount <= 0) throw new Error(t("Budget limit must be a positive number."));
  await db.runAsync(
    `INSERT INTO budget_limits (category, month, limit_amount, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, NULL)
     ON CONFLICT(category, month) WHERE deleted_at IS NULL
     DO UPDATE SET limit_amount = excluded.limit_amount, updated_at = excluded.updated_at`,
    [cleanCategory, month, limitAmount, now, now]
  );
}

export async function deleteBudgetLimit(id: number) {
  const db = await database();
  await db.runAsync("UPDATE budget_limits SET deleted_at = ?, updated_at = ? WHERE id = ?", [new Date().toISOString(), new Date().toISOString(), id]);
}

/**
 * Balances count only rows dated today or earlier. Rows dated later are money that has
 * not moved yet: they are summed separately as "upcoming".
 */
export async function listAccountBalances(): Promise<AccountBalance[]> {
  const db = await database();
  await ensureAccountRowsFromTransactions();
  const todayKey = csvDateToKeyLocal(todayCsvDate());
  const rows = await db.getAllAsync<DbAccount>(
    `SELECT
       accounts.*,
       accounts.opening_balance + COALESCE(SUM(CASE WHEN ${TX_DATE_KEY} <= ? THEN transactions.amount ELSE 0 END), 0) AS current_balance,
       COALESCE(SUM(CASE WHEN ${TX_DATE_KEY} > ? THEN transactions.amount ELSE 0 END), 0) AS upcoming_amount,
       COUNT(CASE WHEN ${TX_DATE_KEY} > ? THEN 1 END) AS upcoming_count,
       COUNT(transactions.id) AS transaction_count
     FROM accounts
     LEFT JOIN transactions ON transactions.account = accounts.name AND transactions.deleted_at IS NULL
     WHERE accounts.deleted_at IS NULL
     GROUP BY accounts.id
     ORDER BY accounts.name COLLATE NOCASE`,
    [todayKey, todayKey, todayKey]
  );
  const links = await linksByAccountInside(db);
  return rows.map((row) => ({ ...accountFromDb(row), ...(links.get(row.id) ?? { linkedTo: [], linkedBy: [] }) }));
}

export async function saveAccount(name: string, openingBalance: number) {
  const db = await database();
  const now = new Date().toISOString();
  const cleanName = name.trim();
  if (!cleanName) throw new Error(t("Account name is required."));
  if (!Number.isFinite(openingBalance)) throw new Error(t("Opening balance must be a valid number."));
  await db.runAsync(
    `INSERT INTO accounts (name, opening_balance, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, NULL)
     ON CONFLICT(name) DO UPDATE SET opening_balance = excluded.opening_balance, updated_at = excluded.updated_at, deleted_at = NULL`,
    [cleanName, openingBalance, now, now]
  );
}

export async function deleteAccount(id: number) {
  const db = await database();
  const now = new Date().toISOString();
  await db.runAsync("UPDATE accounts SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, id]);
}

export async function listRecurringRules(): Promise<RecurringRule[]> {
  const db = await database();
  const rows = await db.getAllAsync<DbRecurringRule>(
    `SELECT *
     FROM recurring_rules
     WHERE deleted_at IS NULL
     ORDER BY active DESC, next_date ASC, created_at DESC`
  );
  return rows.map(recurringFromDb);
}

/**
 * Saves a repeating transaction as a rule only. The rule adds each row on its day
 * (see runDueRecurringRules); future rows are never stored ahead of time, they are
 * shown as planned by listUpcomingRecurring.
 *
 * When the first date is today or earlier, that row is added now and linked to the rule.
 */
export async function createRecurringRule(input: TransactionInput, recurrence: RecurrenceDraft) {
  const db = await database();
  const now = new Date().toISOString();
  const today = todayCsvDate();
  const firstIsDue = csvDateToKeyLocal(input.date) <= csvDateToKeyLocal(today);
  let ruleId = 0;
  let firstTransactionId: number | null = null;
  await db.withTransactionAsync(async () => {
    const result = await db.runAsync(
      `INSERT INTO recurring_rules
         (uid, note, amount, category, report_group, account, currency, start_date, next_date, frequency, active, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, 'VND', ?, ?, ?, 1, ?, ?, NULL)`,
      [
        makeUid("rec"),
        input.note.trim(),
        input.amount,
        input.category.trim(),
        input.reportGroup,
        input.account.trim() || "Cash",
        input.date,
        firstIsDue ? nextOccurrenceAfter(input.date, recurrence.frequency, input.date) : input.date,
        recurrence.frequency,
        now,
        now
      ]
    );
    ruleId = Number(result.lastInsertRowId);
    if (firstIsDue) {
      const inserted = await db.runAsync(
        `INSERT INTO transactions
           (uid, external_id, note, amount, category, report_group, account, currency, date, event, exclude_report, important, recurring_rule_id, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'VND', ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [
          makeUid("tx"),
          input.externalId,
          input.note.trim(),
          input.amount,
          input.category.trim(),
          input.reportGroup,
          input.account.trim() || "Cash",
          input.date,
          input.event,
          input.excludeReport ? 1 : 0,
          input.important ? 1 : 0,
          ruleId,
          now,
          now
        ]
      );
      firstTransactionId = Number(inserted.lastInsertRowId);
    }
  });
  // A first date far in the past has more due rows to catch up on.
  if (firstIsDue) await runDueRecurringRules();
  return { ruleId, firstTransactionId };
}

export async function setRecurringRuleActive(id: number, active: boolean) {
  const db = await database();
  await db.runAsync("UPDATE recurring_rules SET active = ?, updated_at = ? WHERE id = ?", [active ? 1 : 0, new Date().toISOString(), id]);
}

/**
 * Adds every rule row that is due (dated today or earlier) and not yet added.
 * A date that already has a row linked to the rule (kept from before, or edited, or
 * deleted by the user) is skipped, so running this any number of times never
 * duplicates a row.
 */
export async function runDueRecurringRules(): Promise<number> {
  const db = await database();
  const todayKey = csvDateToKeyLocal(todayCsvDate());
  const now = new Date().toISOString();
  let created = 0;
  await db.withTransactionAsync(async () => {
    const rules = await db.getAllAsync<DbRecurringRule>(
      `SELECT *
       FROM recurring_rules
       WHERE deleted_at IS NULL AND active = 1`
    );
    for (const rule of rules) {
      let nextDate = rule.next_date;
      let guard = 0;
      while (csvDateToKeyLocal(nextDate) <= todayKey && guard < 400) {
        const existing = await db.getFirstAsync<{ id: number }>(
          "SELECT id FROM transactions WHERE recurring_rule_id = ? AND date = ? LIMIT 1",
          [rule.id, nextDate]
        );
        if (!existing) {
          await db.runAsync(
            `INSERT INTO transactions
               (uid, external_id, note, amount, category, report_group, account, currency, date, event, exclude_report, important, recurring_rule_id, created_at, updated_at, deleted_at)
             VALUES (?, NULL, ?, ?, ?, ?, ?, 'VND', ?, '', 0, 0, ?, ?, ?, NULL)`,
            [makeUid("tx"), rule.note, rule.amount, rule.category, rule.report_group, rule.account, nextDate, rule.id, now, now]
          );
          created += 1;
        }
        nextDate = nextOccurrenceAfter(rule.start_date, rule.frequency, nextDate);
        guard += 1;
      }
      if (nextDate !== rule.next_date) {
        await db.runAsync("UPDATE recurring_rules SET next_date = ?, updated_at = ? WHERE id = ?", [nextDate, now, rule.id]);
      }
    }
  });
  return created;
}

/**
 * Planned rows of active rules from today up to `days` ahead. Computed, never stored.
 * Dates that already have a row linked to the rule (an edited occurrence) are left out.
 */
export async function listUpcomingRecurring(days = 45, perRule = 6): Promise<UpcomingRecurringRow[]> {
  const db = await database();
  const endKey = csvDateToKeyLocal(addDaysToCsvDate(todayCsvDate(), days));
  const rules = await db.getAllAsync<DbRecurringRule>("SELECT * FROM recurring_rules WHERE deleted_at IS NULL AND active = 1");
  const linked = await db.getAllAsync<{ recurring_rule_id: number; date: string }>(
    "SELECT recurring_rule_id, date FROM transactions WHERE recurring_rule_id IS NOT NULL"
  );
  const taken = new Set(linked.map((row) => `${row.recurring_rule_id}|${row.date}`));
  const upcoming: UpcomingRecurringRow[] = [];
  for (const rule of rules) {
    let date = rule.next_date;
    let count = 0;
    let guard = 0;
    while (csvDateToKeyLocal(date) <= endKey && count < perRule && guard < 400) {
      if (!taken.has(`${rule.id}|${date}`)) {
        upcoming.push({
          ruleId: rule.id,
          note: rule.note,
          amount: rule.amount,
          category: rule.category,
          reportGroup: rule.report_group,
          account: rule.account,
          date,
          frequency: rule.frequency
        });
        count += 1;
      }
      date = nextOccurrenceAfter(rule.start_date, rule.frequency, date);
      guard += 1;
    }
  }
  return upcoming.sort((a, b) => csvDateToKeyLocal(a.date).localeCompare(csvDateToKeyLocal(b.date)));
}

export async function deleteRecurringRule(id: number) {
  const db = await database();
  await db.runAsync("UPDATE recurring_rules SET deleted_at = ?, updated_at = ? WHERE id = ?", [new Date().toISOString(), new Date().toISOString(), id]);
}

export async function listDebtReminders(windowDays = 7): Promise<DebtReminder[]> {
  const db = await database();
  const rows = await db.getAllAsync<{
    debt_id: number;
    counterparty_name: string;
    direction: DebtReminder["direction"];
    kind: DebtReminder["kind"];
    remaining_amount: number;
    due_date: string;
  }>(
    `SELECT
       debts.id AS debt_id,
       counterparties.name AS counterparty_name,
       debts.direction,
       debts.kind,
       MAX(0, debts.principal - COALESCE(SUM(debt_payments.amount), 0)) AS remaining_amount,
       debts.due_date
     FROM debts
     JOIN counterparties ON counterparties.id = debts.counterparty_id
     LEFT JOIN debt_payments ON debt_payments.debt_id = debts.id AND debt_payments.deleted_at IS NULL
     WHERE debts.deleted_at IS NULL
       AND counterparties.deleted_at IS NULL
       AND debts.due_date <> ''
     GROUP BY debts.id
     HAVING remaining_amount > 0.000001`
  );
  return rows
    .map((row) => ({
      debtId: row.debt_id,
      counterpartyName: row.counterparty_name,
      direction: row.direction,
      kind: row.kind,
      remainingAmount: row.remaining_amount,
      dueDate: row.due_date,
      daysUntilDue: daysBetween(todayCsvDate(), row.due_date)
    }))
    .filter((row) => row.daysUntilDue <= windowDays)
    .sort((a, b) => a.daysUntilDue - b.daysUntilDue);
}

export async function listBackupSnapshots(): Promise<BackupSnapshot[]> {
  const db = await database();
  const rows = await db.getAllAsync<DbBackup>(
    `SELECT *
     FROM backup_snapshots
     WHERE deleted_at IS NULL
     ORDER BY created_at DESC
     LIMIT 20`
  );
  return rows.map(backupFromDb);
}

export async function recordBackupSnapshot(filename: string, uri: string, recordCount: number) {
  const db = await database();
  await db.runAsync(
    "INSERT INTO backup_snapshots (filename, uri, record_count, created_at, deleted_at) VALUES (?, ?, ?, ?, NULL)",
    [filename, uri, recordCount, new Date().toISOString()]
  );
}

export async function deleteBackupSnapshot(id: number) {
  const db = await database();
  await db.runAsync("UPDATE backup_snapshots SET deleted_at = ? WHERE id = ?", [new Date().toISOString(), id]);
}

async function ensureAccountRowsFromTransactions() {
  const db = await database();
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT OR IGNORE INTO accounts (name, opening_balance, created_at, updated_at, deleted_at)
     SELECT DISTINCT account, 0, ?, ?, NULL
     FROM transactions
     WHERE deleted_at IS NULL AND account <> ''`,
    [now, now]
  );
}

function budgetFromDb(row: DbBudget): BudgetLimit {
  return {
    id: row.id,
    category: row.category,
    month: row.month,
    limitAmount: row.limit_amount,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at
  };
}

function accountFromDb(row: DbAccount): Omit<AccountBalance, "linkedTo" | "linkedBy"> {
  return {
    id: row.id,
    name: row.name,
    openingBalance: row.opening_balance,
    currentBalance: row.current_balance ?? row.opening_balance,
    upcomingAmount: row.upcoming_amount ?? 0,
    upcomingCount: row.upcoming_count ?? 0,
    transactionCount: row.transaction_count,
    kind: readKind(row.kind, row.name),
    issuer: row.issuer ?? "",
    bankId: readBankId(row.bank_id, row.issuer ?? ""),
    // Cards never carry one, even if an old file or a bug put one there.
    accountNumber: hasAccountNumber(readKind(row.kind, row.name)) ? row.account_number ?? "" : "",
    last4: row.last4 ?? "",
    expiry: row.expiry ?? "",
    status: readStatus(row.status),
    receiving: readReceiving(row, readKind(row.kind, row.name)),
    needsReview: row.needs_review === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at
  };
}

function recurringFromDb(row: DbRecurringRule): RecurringRule {
  return {
    id: row.id,
    uid: row.uid,
    note: row.note,
    amount: row.amount,
    category: row.category,
    reportGroup: row.report_group,
    account: row.account,
    currency: row.currency,
    startDate: row.start_date,
    nextDate: row.next_date,
    frequency: row.frequency,
    active: Boolean(row.active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at
  };
}

function backupFromDb(row: DbBackup): BackupSnapshot {
  return {
    id: row.id,
    filename: row.filename,
    uri: row.uri,
    recordCount: row.record_count,
    createdAt: row.created_at,
    deletedAt: row.deleted_at
  };
}

function monthKey(date: string) {
  const [day, month, year] = date.split("/");
  void day;
  return `${year}-${month}`;
}

function daysBetween(fromDate: string, toDate: string) {
  return Math.round((dateValue(toDate) - dateValue(fromDate)) / 86_400_000);
}

function dateValue(date: string) {
  const [day, month, year] = date.split("/").map(Number);
  return new Date(year, month - 1, day).getTime();
}

function makeUid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
