import { readKind, readStatus } from "../domain/accounts";
import { AccountLinks, canLink } from "../domain/walletLinks";
import { database } from "./database";

/**
 * Which bank accounts and cards each e-wallet is linked to (domain/walletLinks.ts): only the two
 * account ids, never a number. By id, so renaming an account keeps its links. Rows are only soft
 * deleted: a link whose wallet or account is deleted, closed, or no longer of a kind that links goes
 * (pruneLinksInside), and Undo of that change brings it back (restoreLinksInside).
 */

type Db = Awaited<ReturnType<typeof database>>;

export const ACCOUNT_LINKS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS account_links (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    wallet_id INTEGER NOT NULL,
    account_id INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_account_links_wallet ON account_links(wallet_id, deleted_at);`;

type AccountRow = { id: number; name: string; kind: string; status: string; deleted_at: string | null };

async function accountsInside(db: Db) {
  const rows = await db.getAllAsync<AccountRow>("SELECT id, name, kind, status, deleted_at FROM accounts");
  return new Map(rows.map((row) => [row.id, { id: row.id, name: row.name, kind: readKind(row.kind, row.name), status: readStatus(row.status), deleted: Boolean(row.deleted_at) }]));
}

/**
 * The wallet's links become exactly `accountIds` (those that may be linked: canLink). Links that go
 * are soft deleted; one that was there before comes back instead of a new row.
 */
export async function setWalletLinksInside(db: Db, walletId: number, accountIds: number[], now: string) {
  const accounts = await accountsInside(db);
  const wallet = accounts.get(walletId);
  const wanted = new Set(
    wallet && !wallet.deleted
      ? accountIds.filter((id) => {
          const target = accounts.get(id);
          return target && !target.deleted && canLink(wallet, target);
        })
      : []
  );
  const rows = await db.getAllAsync<{ id: number; account_id: number; deleted_at: string | null }>("SELECT id, account_id, deleted_at FROM account_links WHERE wallet_id = ? ORDER BY id", [walletId]);
  const live = new Set<number>();
  for (const row of rows) {
    if (!row.deleted_at && !wanted.has(row.account_id)) await db.runAsync("UPDATE account_links SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, row.id]);
    if (!row.deleted_at && wanted.has(row.account_id)) live.add(row.account_id);
  }
  for (const id of wanted) {
    if (live.has(id)) continue;
    const old = rows.find((row) => row.account_id === id && row.deleted_at);
    if (old) await db.runAsync("UPDATE account_links SET deleted_at = NULL, updated_at = ? WHERE id = ?", [now, old.id]);
    else await db.runAsync("INSERT INTO account_links (wallet_id, account_id, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, NULL)", [walletId, id, now, now]);
    live.add(id);
  }
}

/** Soft deletes every live link that may no longer be (an account deleted, closed, or of another kind now). Returns their ids, for Undo. */
export async function pruneLinksInside(db: Db, now: string) {
  const accounts = await accountsInside(db);
  const rows = await db.getAllAsync<{ id: number; wallet_id: number; account_id: number }>("SELECT id, wallet_id, account_id FROM account_links WHERE deleted_at IS NULL");
  const dropped: number[] = [];
  for (const row of rows) {
    const wallet = accounts.get(row.wallet_id);
    const target = accounts.get(row.account_id);
    if (wallet && target && !wallet.deleted && !target.deleted && canLink(wallet, target)) continue;
    await db.runAsync("UPDATE account_links SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, row.id]);
    dropped.push(row.id);
  }
  return dropped;
}

/** Undo of a prune: those links come back (only the ones that may be links again). */
export async function restoreLinksInside(db: Db, ids: number[], now: string) {
  for (const id of ids) await db.runAsync("UPDATE account_links SET deleted_at = NULL, updated_at = ? WHERE id = ?", [now, id]);
  await pruneLinksInside(db, now);
}

/** Every account's links as names, by account id: only links that hold now. */
export async function linksByAccountInside(db: Db): Promise<Map<number, AccountLinks>> {
  const accounts = await accountsInside(db);
  const rows = await db.getAllAsync<{ wallet_id: number; account_id: number }>("SELECT wallet_id, account_id FROM account_links WHERE deleted_at IS NULL ORDER BY id");
  const links = new Map<number, AccountLinks>();
  const entry = (id: number) => {
    const found = links.get(id) ?? { linkedTo: [], linkedBy: [] };
    links.set(id, found);
    return found;
  };
  for (const row of rows) {
    const wallet = accounts.get(row.wallet_id);
    const target = accounts.get(row.account_id);
    if (!wallet || !target || wallet.deleted || target.deleted || !canLink(wallet, target)) continue;
    if (!entry(wallet.id).linkedTo.includes(target.name)) entry(wallet.id).linkedTo.push(target.name);
    if (!entry(target.id).linkedBy.includes(wallet.name)) entry(target.id).linkedBy.push(wallet.name);
  }
  return links;
}

export async function linksByAccount() {
  return linksByAccountInside(await database());
}
