import { database } from "./database";
import { seedDefaultCategoriesInside } from "./categoryRepository";
import { PAY_CODES_TABLE_SQL } from "./payCodeRepository";
import { REQUEST_CODES_TABLE_SQL } from "./requestCodeRepository";
import { SUBSCRIPTIONS_TABLE_SQL } from "./subscriptionRepository";
import { MY_ACCOUNTS_TABLE_SQL } from "./myAccountsRepository";
import { PAYMENT_QR_TABLE_SQL } from "./paymentQrRepository";
import { ACCOUNT_LINKS_TABLE_SQL } from "./accountLinkRepository";
import { CHALLENGES_TABLE_SQL } from "./challengeRepository";
import { DEBT_PAYMENTS_TABLE_SQL, DEBTS_TABLE_SQL, runPendingMigrations } from "./migrations";
import { mergeOldReceivingAccounts } from "./receivingMerge";
import { backupToFolderIfChosen } from "./autoBackup";
import { t } from "../i18n";

export async function initDb() {
  const db = await database();
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL,
      external_id TEXT,
      note TEXT NOT NULL,
      amount REAL NOT NULL,
      category TEXT NOT NULL,
      report_group TEXT NOT NULL DEFAULT 'income',
      account TEXT NOT NULL,
      currency TEXT NOT NULL,
      date TEXT NOT NULL,
      event TEXT NOT NULL DEFAULT '',
      exclude_report INTEGER NOT NULL DEFAULT 0,
      important INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
    CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category);
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS category_meta (
      name TEXT PRIMARY KEY,
      icon TEXT NOT NULL,
      default_report_group TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS counterparties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );
    ${DEBTS_TABLE_SQL("IF NOT EXISTS debts")};
    CREATE INDEX IF NOT EXISTS idx_debts_counterparty ON debts(counterparty_id);
    ${DEBT_PAYMENTS_TABLE_SQL("IF NOT EXISTS debt_payments")};
    CREATE INDEX IF NOT EXISTS idx_debt_payments_debt ON debt_payments(debt_id, deleted_at);
    CREATE TABLE IF NOT EXISTS undo_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id INTEGER,
      label TEXT NOT NULL,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL,
      undone_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_undo_items_active ON undo_items(undone_at, created_at);
    CREATE TABLE IF NOT EXISTS app_notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      message TEXT NOT NULL,
      target_type TEXT,
      target_id INTEGER,
      read_at TEXT,
      created_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_app_notifications_visible ON app_notifications(deleted_at, created_at);
    CREATE TABLE IF NOT EXISTS budget_limits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      month TEXT NOT NULL,
      limit_amount REAL NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_budget_limits_key ON budget_limits(category, month) WHERE deleted_at IS NULL;
    CREATE TABLE IF NOT EXISTS accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      opening_balance REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE TABLE IF NOT EXISTS recurring_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL UNIQUE,
      note TEXT NOT NULL,
      amount REAL NOT NULL,
      category TEXT NOT NULL,
      report_group TEXT NOT NULL,
      account TEXT NOT NULL,
      currency TEXT NOT NULL,
      start_date TEXT NOT NULL,
      next_date TEXT NOT NULL,
      frequency TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_recurring_rules_active ON recurring_rules(active, next_date, deleted_at);
    CREATE TABLE IF NOT EXISTS backup_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      uri TEXT NOT NULL,
      record_count INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_backup_snapshots_visible ON backup_snapshots(deleted_at, created_at);
    CREATE TABLE IF NOT EXISTS smart_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL UNIQUE,
      content TEXT NOT NULL,
      content_hash TEXT NOT NULL,
      parser_provider TEXT NOT NULL,
      parser_model TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL,
      parsed_count INTEGER NOT NULL DEFAULT 0,
      converted_count INTEGER NOT NULL DEFAULT 0,
      ignored_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_smart_notes_visible ON smart_notes(deleted_at, updated_at);
    CREATE INDEX IF NOT EXISTS idx_smart_notes_hash ON smart_notes(content_hash, deleted_at);
    CREATE TABLE IF NOT EXISTS smart_note_drafts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL UNIQUE,
      note_id INTEGER NOT NULL,
      draft_index INTEGER NOT NULL,
      payload_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      transaction_id INTEGER,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      FOREIGN KEY(note_id) REFERENCES smart_notes(id),
      FOREIGN KEY(transaction_id) REFERENCES transactions(id)
    );
    CREATE INDEX IF NOT EXISTS idx_smart_note_drafts_note ON smart_note_drafts(note_id, deleted_at);
    CREATE TABLE IF NOT EXISTS legacy_review_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kind TEXT NOT NULL,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL,
      resolved_at TEXT,
      resolution TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_legacy_review_items_open ON legacy_review_items(resolved_at, kind);
  `);
  await db.execAsync("DROP INDEX IF EXISTS idx_transactions_dedupe");
  await ensureColumn("transactions", "uid", "TEXT");
  await backfillUids();
  await ensureColumn("transactions", "important", "INTEGER NOT NULL DEFAULT 0");
  await ensureColumn("transactions", "debt_id", "INTEGER");
  await ensureColumn("transactions", "debt_payment_id", "INTEGER");
  const addedReportGroup = await ensureColumn("transactions", "report_group", "TEXT NOT NULL DEFAULT 'income'");
  if (addedReportGroup) await backfillReportGroups();
  await ensureColumn("transactions", "deleted_at", "TEXT");
  // Both legs of a transfer between accounts share one transfer_id.
  await ensureColumn("transactions", "transfer_id", "TEXT");
  // Rows a recurring rule made (or adopted) point at it, so the rule never makes that date twice.
  await ensureColumn("transactions", "recurring_rule_id", "INTEGER");
  await ensureColumn("transactions", "amount_uncertain", "INTEGER NOT NULL DEFAULT 0");
  // Backups: manual / auto / pre_restore, outcome, size, and the folder they were written to
  // (NULL = old snapshot inside the app's own storage).
  // Contacts: email, the phone's contact id (this device only), a copied photo, and when
  // the person was last synced from contacts / reminded about a debt.
  await ensureColumn("counterparties", "email", "TEXT NOT NULL DEFAULT ''");
  await ensureColumn("counterparties", "contact_id", "TEXT");
  await ensureColumn("counterparties", "avatar_uri", "TEXT");
  await ensureColumn("counterparties", "contact_synced_at", "TEXT");
  await ensureColumn("counterparties", "last_reminded_at", "TEXT");
  // Every email of the contact after the first one (newline-separated); `email` is the main one.
  await ensureColumn("counterparties", "other_emails", "TEXT NOT NULL DEFAULT ''");
  await ensureColumn("backup_snapshots", "kind", "TEXT NOT NULL DEFAULT 'manual'");
  await ensureColumn("backup_snapshots", "status", "TEXT NOT NULL DEFAULT 'ok'");
  await ensureColumn("backup_snapshots", "bytes", "INTEGER NOT NULL DEFAULT 0");
  await ensureColumn("backup_snapshots", "dir_uri", "TEXT");
  await ensureColumn("backup_snapshots", "note", "TEXT NOT NULL DEFAULT ''");
  await db.execAsync(PAYMENT_QR_TABLE_SQL);
  await db.execAsync(PAY_CODES_TABLE_SQL);
  // 2.28: the user's own receiving accounts. A new, empty table: no existing row is touched.
  await db.execAsync(MY_ACCOUNTS_TABLE_SQL);
  // Request QRs' codes waiting for the bank's notification (temporary, like pay_codes).
  await db.execAsync(REQUEST_CODES_TABLE_SQL);
  // 2.29: subscriptions and the renewals settled for them. New, empty tables: no existing row is touched.
  await db.execAsync(SUBSCRIPTIONS_TABLE_SQL);
  await ensureColumn("subscriptions", "auto_debts", "INTEGER NOT NULL DEFAULT 1");
  await ensureColumn("subscriptions", "currency", "TEXT NOT NULL DEFAULT 'VND'");
  await ensureColumn("subscriptions", "merchant_keywords", "TEXT NOT NULL DEFAULT ''");
  await ensureColumn("subscription_payments", "currency", "TEXT NOT NULL DEFAULT 'VND'");
  await ensureColumn("subscription_payments", "original_amount", "REAL");
  // 2.30.0 only: a foreign plan's tax + fees in percent. No longer read; kept so the column is the same
  // on every phone (an edit sets it back to 0).
  await ensureColumn("subscriptions", "fee_percent", "REAL NOT NULL DEFAULT 0");
  // Where a plan is managed or cancelled (a web link; "" when none).
  await ensureColumn("subscriptions", "manage_url", "TEXT NOT NULL DEFAULT ''");
  // Its icon: a brand slug, "monogram", or "" (matched by name or link).
  await ensureColumn("subscriptions", "icon_slug", "TEXT NOT NULL DEFAULT ''");
  // 2.40: bills (electricity, rent...) are subscriptions of kind "bill", with when to remind
  // (domain/bills.ts). Every existing row stays a subscription.
  await ensureColumn("subscriptions", "kind", "TEXT NOT NULL DEFAULT 'subscription'");
  await ensureColumn("subscriptions", "remind_days", "INTEGER NOT NULL DEFAULT 3");
  await ensureColumn("subscriptions", "remind_time", "TEXT NOT NULL DEFAULT '09:00'");
  await ensureColumn("subscriptions", "record_on_paid", "INTEGER NOT NULL DEFAULT 0");
  // A due date closed from its reminder without an amount: Home asks for the amount ("" when none).
  await ensureColumn("subscriptions", "paid_unconfirmed", "TEXT NOT NULL DEFAULT ''");
  // 2.31: what an account is (domain/accounts.ts). "" kind reads as cash for "Cash", other otherwise,
  // so no existing row is rewritten. Never a full card number: last4 is 4 digits or empty.
  await ensureColumn("accounts", "kind", "TEXT NOT NULL DEFAULT ''");
  await ensureColumn("accounts", "issuer", "TEXT NOT NULL DEFAULT ''");
  await ensureColumn("accounts", "last4", "TEXT NOT NULL DEFAULT ''");
  await ensureColumn("accounts", "expiry", "TEXT NOT NULL DEFAULT ''");
  await ensureColumn("accounts", "status", "TEXT NOT NULL DEFAULT 'active'");
  // The known bank or wallet, for its logo ("": none; older rows are matched from the issuer when read).
  await ensureColumn("accounts", "bank_id", "TEXT NOT NULL DEFAULT ''");
  // 2.35: the full number of a bank account or e-wallet (not secret: it is shared to get paid). Always
  // '' for cards, which keep last4 only (accountRepository enforces it). Existing rows keep their last4.
  await ensureColumn("accounts", "account_number", "TEXT NOT NULL DEFAULT ''");
  // 2.35: e-wallets linked to bank accounts and cards, by account id. A new, empty table.
  await db.execAsync(ACCOUNT_LINKS_TABLE_SQL);
  // 2.36: receiving money into a bank account or e-wallet (domain/receiving.ts), which replaces the
  // separate my_payment_accounts list (kept, no longer written). Every existing row starts off.
  await ensureColumn("accounts", "receiving", "INTEGER NOT NULL DEFAULT 0");
  await ensureColumn("accounts", "receive_payload", "TEXT NOT NULL DEFAULT ''");
  await ensureColumn("accounts", "receive_source", "TEXT NOT NULL DEFAULT ''");
  await ensureColumn("accounts", "holder_name", "TEXT NOT NULL DEFAULT ''");
  await ensureColumn("accounts", "receive_default", "INTEGER NOT NULL DEFAULT 0");
  await ensureColumn("accounts", "needs_review", "INTEGER NOT NULL DEFAULT 0");
  await ensureColumn("payment_qr_codes", "payload", "TEXT NOT NULL DEFAULT ''");
  await ensureColumn("payment_qr_codes", "bank_id", "TEXT");
  await ensureColumn("payment_qr_codes", "account_number", "TEXT NOT NULL DEFAULT ''");
  await ensureColumn("payment_qr_codes", "account_name", "TEXT NOT NULL DEFAULT ''");
  await ensureColumn("payment_qr_codes", "decode_state", "TEXT NOT NULL DEFAULT ''");
  await ensureColumn("payment_qr_codes", "source", "TEXT NOT NULL DEFAULT 'scan'");
  // "favourite" / "normal" / "unused" (domain/paymentQrUsage.ts): every existing account is normal.
  await ensureColumn("payment_qr_codes", "usage", "TEXT NOT NULL DEFAULT 'normal'");
  // 2.45: spending challenges and the rewards they unlocked. New, empty tables: no existing row is touched.
  await db.execAsync(CHALLENGES_TABLE_SQL);
  await runPendingMigrations(db);
  // After migrations: the debt rework rebuilds the debts table.
  await ensureColumn("debts", "amount_uncertain", "INTEGER NOT NULL DEFAULT 0");
  // Debts made by splitting one amount between several people share a group id ("" on its own).
  await ensureColumn("debts", "group_id", "TEXT NOT NULL DEFAULT ''");
  // Default categories for new users, and the missing ones for existing users (once).
  await seedDefaultCategoriesInside(db);
  await db.execAsync("CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_uid ON transactions(uid)");
  await db.execAsync("CREATE INDEX IF NOT EXISTS idx_transactions_debt_payment ON transactions(debt_payment_id)");
  await db.execAsync(
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_transactions_debt_payment_unique ON transactions(debt_payment_id) WHERE debt_payment_id IS NOT NULL"
  );
  await db.execAsync("CREATE INDEX IF NOT EXISTS idx_transactions_transfer ON transactions(transfer_id) WHERE transfer_id IS NOT NULL");
  await db.execAsync("CREATE INDEX IF NOT EXISTS idx_transactions_recurring ON transactions(recurring_rule_id, date) WHERE recurring_rule_id IS NOT NULL");
  await runPendingMigrations(db);
  // 2.36, once: the old receiving accounts move into Accounts & cards (backed up first).
  await mergeOldReceivingAccounts(db, () => backupToFolderIfChosen(t("Before moving receiving accounts")));
}

async function ensureColumn(table: string, column: string, definition: string) {
  const db = await database();
  const columns = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
  if (!columns.some((item) => item.name === column)) {
    await db.execAsync(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    return true;
  }
  return false;
}

async function backfillUids() {
  const db = await database();
  await db.execAsync("UPDATE transactions SET uid = 'legacy-' || lower(hex(randomblob(16))) WHERE uid IS NULL OR uid = ''");
}

async function backfillReportGroups() {
  const db = await database();
  await db.execAsync(`
    UPDATE transactions
    SET report_group = CASE
      WHEN amount < 0 THEN 'expense'
      WHEN lower(category) LIKE '%gift%' OR lower(category) LIKE '%donation%' OR lower(category) LIKE '%support%' OR lower(category) LIKE '%cho%' OR lower(category) LIKE '%tang%' THEN 'gift'
      WHEN lower(category) LIKE '%refund%' OR lower(category) LIKE '%deposit%' OR lower(category) LIKE '%return%' OR lower(category) LIKE '%hoan%' THEN 'refund'
      WHEN lower(category) LIKE '%transfer%' OR lower(category) LIKE '%chuyen%' THEN 'transfer'
      ELSE 'income'
    END
    WHERE report_group IS NULL OR report_group = '' OR report_group = 'income';
  `);
}

