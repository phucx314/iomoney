import { AccountDetails, AccountStatus, CardWarning, cleanDetails, detailsProblem, hasAccountNumber, readBankId, readKind, readStatus, sameAccount } from "../domain/accounts";
import { ENTRY_DEFAULTS_SETTING } from "../domain/entryDefaults";
import { t } from "../i18n";
import { database } from "./database";
import { linksByAccountInside, pruneLinksInside, restoreLinksInside, setWalletLinksInside } from "./accountLinkRepository";
import { insertMyAccountInside, sameAccountInside } from "./myAccountsRepository";
import { PaymentQrDraft, storedQrFields } from "./paymentQrRepository";
import { createNotification } from "./notificationRepository";
import { getSetting, setSetting } from "./settingsRepository";

/**
 * Accounts, e-wallets and cards: their details (domain/accounts.ts) on the existing `accounts`
 * rows. Balances stay where they were (planningRepository). Ledger rows point at an account by its
 * name, so a rename moves every reference in one transaction. Nothing here is logged.
 */

type Db = Awaited<ReturnType<typeof database>>;

/** Tables whose `account` column holds an account's name. */
const NAME_REFERENCES = ["transactions", "debts", "debt_payments", "recurring_rules", "subscriptions", "pay_codes"];

/** The words for a details problem, for the form. */
function problemText(problem: NonNullable<ReturnType<typeof detailsProblem>>) {
  if (problem === "name") return t("Account name is required.");
  if (problem === "cardNumber") return t("Do not enter a full card number. Keep only the last 4 digits.");
  if (problem === "last4") return t("Last 4 digits must be exactly 4 digits.");
  return t("Enter the expiry as MM/YY.");
}

/** How many live records use an account (transactions, debts, payments, rules, plans). */
async function usageInside(db: Db, name: string) {
  let count = 0;
  for (const table of NAME_REFERENCES.filter((item) => item !== "pay_codes")) {
    const row = await db.getFirstAsync<{ count: number }>(`SELECT COUNT(*) AS count FROM ${table} WHERE account = ? AND deleted_at IS NULL`, [name]);
    count += row?.count ?? 0;
  }
  return count;
}

export async function accountUsage(name: string) {
  return usageInside(await database(), name);
}

/** What happened to the receiving account offered with a scanned QR: added, already one of mine, or none asked for. */
export type ReceivingOutcome = "added" | "exists" | "none";

/**
 * Adds an account (id null) or changes one. A new name moves every record that points at the old
 * one, in the same transaction; a name another live account has is refused (no silent merge).
 * `receiving`: a scanned QR the user also wants to be paid into. It goes to My receiving accounts
 * (full number and holder name live there only) in the same transaction, unless the same account is
 * already one of mine.
 * `links`: a wallet's linked bank accounts and cards, by id (only those that may be linked are kept);
 * undefined leaves them as they are. Links that no longer hold after the save (the wallet became a
 * card, the account was closed) are dropped.
 */
export async function saveAccountDetails(id: number | null, input: AccountDetails, openingBalance?: number, receiving?: PaymentQrDraft, links?: number[]): Promise<ReceivingOutcome> {
  if (openingBalance !== undefined && !Number.isFinite(openingBalance)) throw new Error(t("Opening balance must be a valid number."));
  const details = cleanDetails(input);
  const problem = detailsProblem(details);
  if (problem) throw new Error(problemText(problem));
  const db = await database();
  const now = new Date().toISOString();
  let outcome: ReceivingOutcome = "none";
  await db.withTransactionAsync(async () => {
    outcome = await saveReceivingInside(db, receiving, now);
    const taken = await db.getFirstAsync<{ id: number; deleted_at: string | null }>("SELECT id, deleted_at FROM accounts WHERE name = ?", [details.name]);
    if (taken && taken.id !== id && !taken.deleted_at) throw new Error(t("An account with this name already exists."));
    // A removed account kept the name: it gives the name up (it is not shown anywhere).
    if (taken && taken.id !== id && taken.deleted_at) await db.runAsync("UPDATE accounts SET name = ?, updated_at = ? WHERE id = ?", [`${details.name} #${taken.id}`, now, taken.id]);
    if (id === null) {
      // The same bank account or wallet already here (a second scan of its QR, say): not added twice.
      const same = (await liveDetailsInside(db)).find((saved) => sameAccount(details, saved));
      if (same) throw new Error(t("This account is already saved as {{name}}.", { name: same.name }));
      const inserted = await db.runAsync(
        `INSERT INTO accounts (name, opening_balance, kind, issuer, bank_id, account_number, last4, expiry, status, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
        [details.name, openingBalance ?? 0, details.kind, details.issuer, details.bankId, details.accountNumber, details.last4, details.expiry, details.status, now, now]
      );
      if (links !== undefined) await setWalletLinksInside(db, Number(inserted.lastInsertRowId), links, now);
      return;
    }
    const saved = await db.getFirstAsync<{ name: string }>("SELECT name FROM accounts WHERE id = ?", [id]);
    if (!saved) throw new Error("account not found");
    // The opening balance only when the user opened and changed it; otherwise it stays as it was.
    if (openingBalance !== undefined) await db.runAsync("UPDATE accounts SET opening_balance = ? WHERE id = ?", [openingBalance, id]);
    await db.runAsync("UPDATE accounts SET name = ?, kind = ?, issuer = ?, bank_id = ?, account_number = ?, last4 = ?, expiry = ?, status = ?, updated_at = ? WHERE id = ?", [
      details.name,
      details.kind,
      details.issuer,
      details.bankId,
      details.accountNumber,
      details.last4,
      details.expiry,
      details.status,
      now,
      id
    ]);
    if (saved.name !== details.name) await renameReferencesInside(db, saved.name, details.name, now);
    if (links !== undefined) await setWalletLinksInside(db, id, links, now);
    await pruneLinksInside(db, now);
  });
  return outcome;
}

/** The scanned QR as one of my receiving accounts; the same account twice is skipped quietly (paymentAccountKey). */
async function saveReceivingInside(db: Db, receiving: PaymentQrDraft | undefined, now: string): Promise<ReceivingOutcome> {
  const fields = receiving ? storedQrFields(receiving) : null;
  if (!fields) return "none";
  if (await sameAccountInside(db, fields)) return "exists";
  await insertMyAccountInside(db, fields, now);
  return "added";
}

type DbDetails = { name: string; kind: string; issuer: string; bank_id: string; account_number: string; last4: string; expiry: string; status: string; updated_at: string };

/** A stored row read back as details (cleanDetails: a card never shows a full number). */
function detailsFromDb(row: DbDetails): AccountDetails {
  const kind = readKind(row.kind, row.name);
  return {
    name: row.name,
    kind,
    issuer: row.issuer ?? "",
    bankId: readBankId(row.bank_id, row.issuer ?? ""),
    accountNumber: hasAccountNumber(kind) ? row.account_number ?? "" : "",
    last4: row.last4 ?? "",
    expiry: row.expiry ?? "",
    status: readStatus(row.status)
  };
}

async function liveDetailsInside(db: Db) {
  const rows = await db.getAllAsync<DbDetails>("SELECT name, kind, issuer, bank_id, account_number, last4, expiry, status, updated_at FROM accounts WHERE deleted_at IS NULL ORDER BY id");
  return rows.map(detailsFromDb);
}

/** Every record (deleted ones too, so a restore from Trash still finds it) and the entry defaults follow a new name. */
async function renameReferencesInside(db: Db, from: string, to: string, now: string) {
  for (const table of NAME_REFERENCES) {
    const stamp = table === "pay_codes" ? "" : ", updated_at = ?";
    await db.runAsync(`UPDATE ${table} SET account = ?${stamp} WHERE account = ?`, table === "pay_codes" ? [to, from] : [to, now, from]);
  }
  const raw = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = ?", [ENTRY_DEFAULTS_SETTING]);
  if (!raw?.value) return;
  try {
    const defaults = JSON.parse(raw.value) as Record<string, unknown>;
    let changed = false;
    for (const key of ["transactionAccount", "debtAccount"]) {
      if (defaults[key] === from) {
        defaults[key] = to;
        changed = true;
      }
    }
    if (changed) await db.runAsync("UPDATE settings SET value = ? WHERE key = ?", [JSON.stringify(defaults), ENTRY_DEFAULTS_SETTING]);
  } catch {
    // Unreadable defaults are left as they are.
  }
}

/** What a status change or a delete undid, for Undo: the status before and the wallet links that went with it. */
export type AccountChange = { status: AccountStatus; links: number[] };

/** A closed account loses its wallet links (Undo brings them back with the status). */
export async function setAccountStatus(id: number, status: AccountStatus): Promise<AccountChange> {
  const db = await database();
  const now = new Date().toISOString();
  let change: AccountChange = { status: "active", links: [] };
  await db.withTransactionAsync(async () => {
    const before = await db.getFirstAsync<{ status: string }>("SELECT status FROM accounts WHERE id = ?", [id]);
    await db.runAsync("UPDATE accounts SET status = ?, updated_at = ? WHERE id = ?", [status, now, id]);
    change = { status: readStatus(before?.status), links: await pruneLinksInside(db, now) };
  });
  return change;
}

/** Undo of setAccountStatus or deleteUnusedAccount: the account as it was, with its links. */
export async function undoAccountChange(id: number, change: AccountChange) {
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync("UPDATE accounts SET status = ?, deleted_at = NULL, updated_at = ? WHERE id = ?", [change.status, now, id]);
    await restoreLinksInside(db, change.links, now);
  });
}

/** Removes an account no record uses (to Trash, with its wallet links; undoAccountChange brings both back); one in use is refused (mark it closed instead). */
export async function deleteUnusedAccount(id: number): Promise<AccountChange> {
  const db = await database();
  const now = new Date().toISOString();
  let refused = false;
  let change: AccountChange = { status: "active", links: [] };
  await db.withTransactionAsync(async () => {
    const saved = await db.getFirstAsync<{ name: string; status: string }>("SELECT name, status FROM accounts WHERE id = ? AND deleted_at IS NULL", [id]);
    if (!saved) return;
    if ((await usageInside(db, saved.name)) > 0) {
      refused = true;
      return;
    }
    await db.runAsync("UPDATE accounts SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, id]);
    change = { status: readStatus(saved.status), links: await pruneLinksInside(db, now) };
  });
  if (refused) throw new Error(t("This account is used by records. Mark it closed instead."));
  return change;
}

// ---------------------------------------------------------------------------
// Card warnings in the bell
// ---------------------------------------------------------------------------

/** Warnings already put in the bell, so each shows once (until its reason or expiry changes). */
export const CARD_WARNINGS_NOTIFIED_SETTING = "cardWarningsNotified";

/** One bell notification per warning; `message` words it. Returns how many were added. */
export async function notifyCardWarnings(warnings: CardWarning[], message: (warning: CardWarning) => string) {
  const raw = await getSetting(CARD_WARNINGS_NOTIFIED_SETTING);
  let seen: string[] = [];
  try {
    seen = raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    seen = [];
  }
  const keys = warnings.map((warning) => `${warning.account.name}|${warning.reason}|${warning.account.expiry}`);
  let added = 0;
  for (const [index, warning] of warnings.entries()) {
    if (seen.includes(keys[index])) continue;
    await createNotification({ type: "warning", message: message(warning) });
    added += 1;
  }
  // Only the warnings that still hold are kept: one that comes back later is told again.
  await setSetting(CARD_WARNINGS_NOTIFIED_SETTING, JSON.stringify(keys));
  return added;
}

// ---------------------------------------------------------------------------
// Backup
// ---------------------------------------------------------------------------

/**
 * An account's details in a backup, keyed by its name (accounts have no other id). Since 2.35 a
 * wallet's `linkedTo` (names of its linked accounts) too; files without it leave links as they are.
 */
export type AccountDetailRecord = AccountDetails & { uid: string; updatedAt: string; linkedTo?: string[] };

/** Since 2.35 a bank account's or e-wallet's `accountNumber` is in the record too (JSON: older versions ignore it); never a card's. */
export async function allAccountDetailsForExport(): Promise<AccountDetailRecord[]> {
  const db = await database();
  const rows = await db.getAllAsync<DbDetails & { id: number }>("SELECT id, name, kind, issuer, bank_id, account_number, last4, expiry, status, updated_at FROM accounts WHERE deleted_at IS NULL ORDER BY id");
  const links = await linksByAccountInside(db);
  return rows.map(({ id, ...row }) => {
    const details = detailsFromDb(row);
    const linkedTo = links.get(id)?.linkedTo ?? [];
    return { uid: row.name, ...details, ...(details.kind === "ewallet" ? { linkedTo } : {}), updatedAt: row.updated_at };
  });
}

/**
 * Details from a backup onto the account of the same name (made when missing). The opening balance
 * is not touched. Anything that does not pass the checks (a long number, a bad expiry) is left out.
 * A file from before 2.35 has no account number: a number already here for the same account stays.
 * A card's number is never read, whatever the file says.
 */
export async function importAccountDetailsInside(db: Db, records: AccountDetailRecord[]) {
  const now = new Date().toISOString();
  for (const record of records) {
    if (!record || typeof record.name !== "string" || !record.name.trim()) continue;
    const fileNumber = typeof record.accountNumber === "string" ? record.accountNumber : "";
    const here = await db.getFirstAsync<DbDetails>("SELECT name, kind, issuer, bank_id, account_number, last4, expiry, status, updated_at FROM accounts WHERE name = ?", [record.name.trim()]);
    const kept = here ? detailsFromDb(here) : null;
    const read = cleanDetails({
      name: record.name,
      kind: readKind(record.kind, record.name),
      issuer: typeof record.issuer === "string" ? record.issuer : "",
      bankId: readBankId(typeof record.bankId === "string" ? record.bankId : "", typeof record.issuer === "string" ? record.issuer : ""),
      accountNumber: fileNumber,
      last4: typeof record.last4 === "string" && /^\d{4}$/.test(record.last4) ? record.last4 : "",
      expiry: typeof record.expiry === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(record.expiry) ? record.expiry : "",
      status: readStatus(record.status)
    });
    const keepNumber = !read.accountNumber && kept?.accountNumber && hasAccountNumber(read.kind) && (!read.last4 || read.last4 === kept.last4);
    const details = keepNumber && kept ? cleanDetails({ ...read, accountNumber: kept.accountNumber }) : read;
    if (detailsProblem(details)) continue;
    await db.runAsync(
      `INSERT INTO accounts (name, opening_balance, kind, issuer, bank_id, account_number, last4, expiry, status, created_at, updated_at, deleted_at)
       VALUES (?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)
       ON CONFLICT(name) DO UPDATE SET kind = excluded.kind, issuer = excluded.issuer, bank_id = excluded.bank_id, account_number = excluded.account_number,
         last4 = excluded.last4, expiry = excluded.expiry, status = excluded.status, updated_at = excluded.updated_at`,
      [details.name, details.kind, details.issuer, details.bankId, details.accountNumber, details.last4, details.expiry, details.status, now, record.updatedAt || now]
    );
  }
  // Links after every account is in, by name: a wallet's list from the file replaces its links here.
  for (const record of records) {
    if (!record || typeof record.name !== "string" || !Array.isArray(record.linkedTo)) continue;
    const wallet = await db.getFirstAsync<{ id: number }>("SELECT id FROM accounts WHERE name = ? AND deleted_at IS NULL", [record.name.trim()]);
    if (!wallet) continue;
    const ids: number[] = [];
    for (const name of record.linkedTo.filter((item): item is string => typeof item === "string")) {
      const linked = await db.getFirstAsync<{ id: number }>("SELECT id FROM accounts WHERE name = ? AND deleted_at IS NULL", [name.trim()]);
      if (linked) ids.push(linked.id);
    }
    await setWalletLinksInside(db, wallet.id, ids, now);
  }
}

export async function importAccountDetails(records: AccountDetailRecord[]) {
  const db = await database();
  await db.withTransactionAsync(async () => {
    await importAccountDetailsInside(db, records);
  });
}
