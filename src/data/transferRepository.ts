import { TransferDraft } from "../domain/types";
import { database } from "./database";
import { captureTransactionCreateUndoInside, captureTransactionUndoInside } from "./maintenanceRepository";
import { t } from "../i18n";

/**
 * A transfer moves money between two of the user's own accounts. It is stored as two
 * rows that share a transfer_id: the "from" leg (negative) and the "to" leg (positive).
 * Both use report group "transfer", change account balances, and are never income or
 * expense in reports.
 */
export const TRANSFER_CATEGORY = "Transfer";

type DbExecutor = Awaited<ReturnType<typeof database>>;

export async function createTransfer(draft: TransferDraft) {
  validateTransfer(draft);
  const db = await database();
  const now = new Date().toISOString();
  const transferId = makeTransferId();
  const ids: number[] = [];
  await db.withTransactionAsync(async () => {
    for (const leg of legsOf(draft)) {
      const result = await db.runAsync(
        `INSERT INTO transactions
           (uid, external_id, note, amount, category, report_group, account, currency, date, event, exclude_report, important, transfer_id, created_at, updated_at, deleted_at)
         VALUES (?, NULL, ?, ?, ?, 'transfer', ?, 'VND', ?, '', 0, 0, ?, ?, ?, NULL)`,
        [makeUid(), draft.note.trim(), leg.amount, TRANSFER_CATEGORY, leg.account, draft.date, transferId, now, now]
      );
      ids.push(Number(result.lastInsertRowId));
    }
    await captureTransactionCreateUndoInside(db, ids, t("Transfer {{from}} to {{to}}", { from: draft.fromAccount, to: draft.toAccount }));
  });
  return transferId;
}

export async function updateTransfer(draft: TransferDraft) {
  if (!draft.transferId) throw new Error(t("Transfer is missing."));
  validateTransfer(draft);
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const legs = await legRowsInside(db, draft.transferId!);
    const out = legs.find((leg) => leg.amount < 0);
    const into = legs.find((leg) => leg.amount >= 0);
    if (!out || !into) throw new Error(t("This transfer is missing one of its two rows."));
    const [fromLeg, toLeg] = legsOf(draft);
    for (const [row, leg] of [
      [out, fromLeg],
      [into, toLeg]
    ] as const) {
      await captureTransactionUndoInside(db, "update", row.id, t("Edited transfer"));
      await db.runAsync(
        "UPDATE transactions SET note = ?, amount = ?, account = ?, date = ?, updated_at = ? WHERE id = ?",
        [draft.note.trim(), leg.amount, leg.account, draft.date, now, row.id]
      );
    }
  });
}

export async function getTransferDraft(transferId: string): Promise<TransferDraft | null> {
  const db = await database();
  const legs = await legRowsInside(db, transferId);
  const out = legs.find((leg) => leg.amount < 0);
  const into = legs.find((leg) => leg.amount >= 0);
  if (!out || !into) return null;
  return {
    transferId,
    fromAccount: out.account,
    toAccount: into.account,
    amount: Math.abs(out.amount),
    date: out.date,
    note: out.note
  };
}

/** Moves both legs to Trash (Undo can bring them back). */
export async function deleteTransfer(transferId: string) {
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const legs = await legRowsInside(db, transferId);
    for (const leg of legs) {
      await captureTransactionUndoInside(db, "delete", leg.id, t("Deleted transfer"));
      await db.runAsync("UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, leg.id]);
    }
  });
}

/** Ids of both legs of every transfer touched by `ids` (deleting one leg deletes the pair). */
export async function expandTransferIdsInside(db: DbExecutor, ids: number[]) {
  if (ids.length === 0) return ids;
  const rows = await db.getAllAsync<{ id: number }>(
    `SELECT partner.id
     FROM transactions source
     JOIN transactions partner ON partner.transfer_id = source.transfer_id
     WHERE source.id IN (${ids.map(() => "?").join(", ")})
       AND source.transfer_id IS NOT NULL
       AND partner.deleted_at IS NULL`,
    ids
  );
  return Array.from(new Set([...ids, ...rows.map((row) => row.id)]));
}

async function legRowsInside(db: DbExecutor, transferId: string) {
  return db.getAllAsync<{ id: number; amount: number; account: string; date: string; note: string }>(
    "SELECT id, amount, account, date, note FROM transactions WHERE transfer_id = ? AND deleted_at IS NULL ORDER BY amount ASC",
    [transferId]
  );
}

function legsOf(draft: TransferDraft) {
  const amount = Math.abs(draft.amount);
  return [
    { account: draft.fromAccount.trim(), amount: -amount },
    { account: draft.toAccount.trim(), amount }
  ];
}

function validateTransfer(draft: TransferDraft) {
  if (!draft.fromAccount.trim() || !draft.toAccount.trim()) throw new Error(t("Choose both accounts."));
  if (draft.fromAccount.trim() === draft.toAccount.trim()) throw new Error(t("Choose two different accounts."));
  if (!Number.isFinite(draft.amount) || Math.abs(draft.amount) <= 0) throw new Error(t("Amount must be more than zero."));
}

export function makeTransferId() {
  return `trf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function makeUid() {
  return `tx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
