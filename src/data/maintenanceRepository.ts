import { CleanupItem, CleanupRecordType, UndoItem } from "../domain/types";
import { database } from "./database";
import { formatVnd } from "../shared/format";
import { t } from "../i18n";

type DbExecutor = Awaited<ReturnType<typeof database>>;

/** A whole row as read with SELECT *. Restored column by column, so layout changes do not break Undo. */
type RowSnapshot = Record<string, unknown> & { id: number };
export type TransactionSnapshot = RowSnapshot & { debt_id?: number | null; debt_payment_id?: number | null };
type DebtSnapshot = RowSnapshot;
type DebtPaymentSnapshot = RowSnapshot & { debt_id: number };

/**
 * A debt as it was, with its rows and payments. `reviewItemId`: the "Review old data" card
 * that was answered with this change; Undo opens it again.
 */
export type DebtUndoSnapshot = { debt: DebtSnapshot; transactions: TransactionSnapshot[]; debtPayments?: DebtPaymentSnapshot[]; reviewItemId?: number };

type UndoPayload =
  | { transaction: TransactionSnapshot; debtPayment?: DebtPaymentSnapshot | null }
  | { debtPayment: DebtPaymentSnapshot; transactions?: TransactionSnapshot[] }
  | DebtUndoSnapshot
  | { debtSnapshots: DebtUndoSnapshot[] }
  /** A split edited at once: its debts as they were, people added since, my part's row made or as it was. */
  | { debtSnapshots: DebtUndoSnapshot[]; debtIds: number[]; transactionIds: number[]; transactionSnapshots: TransactionSnapshot[] }
  | { transactionIds: number[] }
  /** Debts made (one, or a split's); a split's "my part" row with them. */
  | { debtIds: number[]; transactionIds?: number[] }
  | {
      mergedPerson: RowSnapshot;
      intoId: number;
      debtIds: number[];
      intoBefore: Record<string, unknown>;
      qrIds?: number[];
      /** Subscription members moved or merged (subscriptionRepository.MembersMoved). */
      subscriptionMembers?: { moved: number[]; merged: { removedId: number; keptId: number; keptShareBefore: number | null }[] };
    }
  | { counterparty: RowSnapshot }
  | { contactsImport: { createdIds: number[]; before: Array<RowSnapshot & { deleted_at: string | null }>; createdQrIds: number[]; revivedQrIds: number[] } };

type UndoInsert = {
  action: UndoItem["action"];
  targetType: UndoItem["targetType"];
  targetId: number | null;
  label: string;
  payload: UndoPayload;
};

export async function listCleanupItems(): Promise<CleanupItem[]> {
  const db = await database();
  const [transactions, debts, counterparties] = await Promise.all([
    db.getAllAsync<{ id: number; note: string; amount: number; date: string; deleted_at: string }>(
      `SELECT id, note, amount, date, deleted_at
       FROM transactions
       WHERE deleted_at IS NOT NULL
       ORDER BY deleted_at DESC, id DESC`
    ),
    db.getAllAsync<{ id: number; counterparty_name: string; principal_amount: number; deleted_at: string }>(
      `SELECT d.id, c.name AS counterparty_name, d.principal AS principal_amount, d.deleted_at
       FROM debts d
       JOIN counterparties c ON c.id = d.counterparty_id
       WHERE d.deleted_at IS NOT NULL
       ORDER BY d.deleted_at DESC, d.id DESC`
    ),
    db.getAllAsync<{ id: number; name: string; type: string; deleted_at: string }>(
      `SELECT id, name, type, deleted_at
       FROM counterparties
       WHERE deleted_at IS NOT NULL
       ORDER BY deleted_at DESC, id DESC`
    )
  ]);

  return [
    ...transactions.map((item) => ({
      key: cleanupKey("transaction", item.id),
      type: "transaction" as const,
      id: item.id,
      title: item.note || t("Transaction"),
      subtitle: `${item.date} / ${formatSigned(item.amount)}`,
      deletedAt: item.deleted_at
    })),
    ...debts.map((item) => ({
      key: cleanupKey("debt", item.id),
      type: "debt" as const,
      id: item.id,
      title: item.counterparty_name,
      subtitle: `${t("Debt")} / ${formatSigned(item.principal_amount)}`,
      deletedAt: item.deleted_at
    })),
    ...counterparties.map((item) => ({
      key: cleanupKey("counterparty", item.id),
      type: "counterparty" as const,
      id: item.id,
      title: item.name,
      subtitle: item.type === "organization" ? "Organization" : "Person",
      deletedAt: item.deleted_at
    }))
  ].sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
}

export async function purgeCleanupItems(items: Array<{ type: CleanupRecordType; id: number }>) {
  if (items.length === 0) return;
  const db = await database();
  await db.withTransactionAsync(async () => {
    for (const item of items) {
      if (item.type === "transaction") {
        await db.runAsync("DELETE FROM transactions WHERE id = ? AND deleted_at IS NOT NULL", [item.id]);
      }
      if (item.type === "debt") {
        const purgeable = await db.getFirstAsync<{ id: number }>("SELECT id FROM debts WHERE id = ? AND deleted_at IS NOT NULL", [item.id]);
        if (!purgeable) continue;
        // Ledger rows the user chose to keep (still alive) stay; only deleted ones go.
        await db.runAsync(
          "DELETE FROM transactions WHERE deleted_at IS NOT NULL AND (debt_id = ? OR debt_payment_id IN (SELECT id FROM debt_payments WHERE debt_id = ?))",
          [item.id, item.id]
        );
        await db.runAsync("DELETE FROM debt_payments WHERE debt_id = ?", [item.id]);
        await db.runAsync("DELETE FROM debts WHERE id = ?", [item.id]);
      }
      if (item.type === "counterparty") {
        await db.runAsync("DELETE FROM counterparties WHERE id = ? AND deleted_at IS NOT NULL", [item.id]);
      }
    }
    await db.runAsync("DELETE FROM undo_items");
  });
}

export async function listUndoItems(): Promise<UndoItem[]> {
  const db = await database();
  const rows = await db.getAllAsync<{
    id: number;
    action: UndoItem["action"];
    target_type: UndoItem["targetType"];
    target_id: number | null;
    label: string;
    created_at: string;
    undone_at: string | null;
  }>(
    `SELECT id, action, target_type, target_id, label, created_at, undone_at
     FROM undo_items
     WHERE undone_at IS NULL
     ORDER BY created_at DESC, id DESC
     LIMIT 10`
  );
  return rows.map((row) => ({
    id: row.id,
    action: row.action,
    targetType: row.target_type,
    targetId: row.target_id,
    label: row.label,
    createdAt: row.created_at,
    undoneAt: row.undone_at
  }));
}

export async function undoItem(undoId: number) {
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const item = await db.getFirstAsync<{ id: number; action: UndoItem["action"]; target_type: UndoItem["targetType"]; payload: string }>(
      "SELECT id, action, target_type, payload FROM undo_items WHERE id = ? AND undone_at IS NULL",
      [undoId]
    );
    if (!item) throw new Error(t("Undo item not found."));
    const payload = JSON.parse(item.payload) as UndoPayload;

    if ("transaction" in payload) {
      await restoreRowInside(db, "transactions", payload.transaction);
      if (payload.debtPayment) await restoreRowInside(db, "debt_payments", payload.debtPayment);
    }
    if ("debtPayment" in payload && !("transaction" in payload)) {
      await restoreRowInside(db, "debt_payments", payload.debtPayment);
      for (const transaction of payload.transactions ?? []) await restoreRowInside(db, "transactions", transaction);
      // A row created after the snapshot (e.g. "Add to ledger" on a legacy payment) goes away.
      const keep = new Set((payload.transactions ?? []).map((row) => row.id));
      const current = await db.getAllAsync<{ id: number }>("SELECT id FROM transactions WHERE debt_payment_id = ? AND deleted_at IS NULL", [payload.debtPayment.id]);
      for (const row of current) {
        if (!keep.has(row.id)) await db.runAsync("UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, row.id]);
      }
    }
    if ("debt" in payload) await restoreDebtSnapshotInside(db, payload, now);
    // A person edited or removed from the contact book: their row as it was.
    if ("counterparty" in payload) await restoreRowInside(db, "counterparties", payload.counterparty);
    if ("contactsImport" in payload) {
      // Contacts import: people as they were, added ones to Trash (unless they have debts by now).
      const { createdIds, before, createdQrIds, revivedQrIds } = payload.contactsImport;
      const hasDebts = async (id: number) => Boolean(await db.getFirstAsync("SELECT id FROM debts WHERE counterparty_id = ? AND deleted_at IS NULL LIMIT 1", [id]));
      for (const row of before) {
        if (!(row.deleted_at && (await hasDebts(row.id)))) await restoreRowInside(db, "counterparties", row);
      }
      for (const id of createdIds) {
        if (!(await hasDebts(id))) await db.runAsync("UPDATE counterparties SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL", [now, now, id]);
      }
      for (const id of [...createdQrIds, ...revivedQrIds]) {
        await db.runAsync("UPDATE payment_qr_codes SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL", [now, now, id]);
      }
    }
    if ("debtSnapshots" in payload) {
      for (const snapshot of payload.debtSnapshots) await restoreDebtSnapshotInside(db, snapshot, now);
    }
    if ("transactionSnapshots" in payload) {
      for (const row of payload.transactionSnapshots) await restoreRowInside(db, "transactions", row);
    }
    if ("transactionIds" in payload) {
      for (const id of payload.transactionIds ?? []) {
        const row = await db.getFirstAsync<{ debt_payment_id: number | null }>("SELECT debt_payment_id FROM transactions WHERE id = ?", [id]);
        await db.runAsync("UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, id]);
        // Undoing a recorded payment removes the payment with its row.
        if (row?.debt_payment_id) await db.runAsync("UPDATE debt_payments SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, row.debt_payment_id]);
      }
    }
    if ("mergedPerson" in payload) {
      // Un-merge: the person comes back, their debts move back, the target's details are restored.
      await restoreRowInside(db, "counterparties", payload.mergedPerson);
      for (const id of payload.debtIds) await db.runAsync("UPDATE debts SET counterparty_id = ? WHERE id = ?", [payload.mergedPerson.id, id]);
      const before = payload.intoBefore as { phone: string; email: string; other_emails?: string; contact_id: string | null; avatar_uri: string | null; last_reminded_at?: string | null };
      await db.runAsync("UPDATE counterparties SET phone = ?, email = ?, other_emails = ?, contact_id = ?, avatar_uri = ?, last_reminded_at = ? WHERE id = ?", [
        before.phone,
        before.email,
        before.other_emails ?? "",
        before.contact_id,
        before.avatar_uri,
        before.last_reminded_at ?? null,
        payload.intoId
      ]);
      for (const id of payload.qrIds ?? []) {
        await db.runAsync("UPDATE payment_qr_codes SET counterparty_uid = ?, updated_at = ? WHERE id = ?", [String(payload.mergedPerson.uid), now, id]);
      }
      // Their places in shared subscriptions (subscriptionRepository.moveSubscriptionMembersInside), back as they were.
      const members = payload.subscriptionMembers;
      for (const id of members?.moved ?? []) {
        await db.runAsync("UPDATE subscription_members SET counterparty_uid = ?, updated_at = ? WHERE id = ?", [String(payload.mergedPerson.uid), now, id]);
      }
      for (const item of members?.merged ?? []) {
        await db.runAsync("UPDATE subscription_members SET deleted_at = NULL, updated_at = ? WHERE id = ?", [now, item.removedId]);
        await db.runAsync("UPDATE subscription_members SET share = ?, updated_at = ? WHERE id = ?", [item.keptShareBefore, now, item.keptId]);
      }
    }
    if ("debtIds" in payload && !("mergedPerson" in payload)) {
      for (const id of payload.debtIds) {
        await db.runAsync("UPDATE debts SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, id]);
        await db.runAsync(
          "UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE deleted_at IS NULL AND (debt_id = ? OR debt_payment_id IN (SELECT id FROM debt_payments WHERE debt_id = ?))",
          [now, now, id, id]
        );
        await db.runAsync("UPDATE debt_payments SET deleted_at = ?, updated_at = ? WHERE debt_id = ? AND deleted_at IS NULL", [now, now, id]);
      }
    }

    await db.runAsync("UPDATE undo_items SET undone_at = ? WHERE id = ?", [now, undoId]);
  });
}

async function restoreDebtSnapshotInside(db: DbExecutor, snapshot: DebtUndoSnapshot, now: string) {
  await restoreRowInside(db, "debts", snapshot.debt);
  for (const transaction of snapshot.transactions) await restoreRowInside(db, "transactions", transaction);
  for (const payment of snapshot.debtPayments ?? []) await restoreRowInside(db, "debt_payments", payment);
  const keep = new Set(snapshot.transactions.map((row) => row.id));
  // An opening row created after the snapshot (kind changed to cash) is not in it: remove it.
  const opening = await db.getAllAsync<{ id: number }>("SELECT id FROM transactions WHERE deleted_at IS NULL AND debt_id = ?", [snapshot.debt.id]);
  for (const row of opening) {
    if (!keep.has(row.id)) await db.runAsync("UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, row.id]);
  }
  // A payment that is legacy again (its "add to ledger" undone) has no ledger row by definition.
  // Other payment rows made later stay with their payments.
  for (const payment of snapshot.debtPayments ?? []) {
    if (Number(payment.legacy) !== 1) continue;
    const rows = await db.getAllAsync<{ id: number }>("SELECT id FROM transactions WHERE deleted_at IS NULL AND debt_payment_id = ?", [payment.id]);
    for (const row of rows) {
      if (!keep.has(row.id)) await db.runAsync("UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, row.id]);
    }
  }
  if (snapshot.reviewItemId) {
    await db.runAsync("UPDATE legacy_review_items SET resolved_at = NULL, resolution = NULL WHERE id = ?", [snapshot.reviewItemId]);
  }
}

/** A debt as it is now (before a change), for Undo. */
export async function snapshotDebtInside(db: DbExecutor, debtId: number, reviewItemId?: number): Promise<DebtUndoSnapshot | null> {
  const debt = await getDebtSnapshotInside(db, debtId);
  if (!debt) return null;
  return {
    debt,
    transactions: await getDebtTransactionSnapshotsInside(db, debtId),
    debtPayments: await getDebtPaymentSnapshotsInside(db, debtId),
    reviewItemId
  };
}

/** One Undo entry for one or several debt snapshots taken before a change. */
export async function recordDebtSnapshotsUndoInside(db: DbExecutor, snapshots: DebtUndoSnapshot[], label: string) {
  if (snapshots.length === 0) return;
  if (snapshots.length === 1) {
    await recordUndoItemInside(db, { action: "update", targetType: "debt", targetId: Number(snapshots[0].debt.id), label, payload: snapshots[0] });
    return;
  }
  await recordUndoItemInside(db, { action: "update", targetType: "debt_batch", targetId: null, label, payload: { debtSnapshots: snapshots } });
}

export async function captureTransactionUndoInside(db: DbExecutor, action: "update" | "delete", id: number, label: string) {
  const transaction = await getTransactionSnapshotInside(db, id);
  if (!transaction) return;
  const debtPayment = transaction.debt_payment_id ? await getDebtPaymentSnapshotInside(db, transaction.debt_payment_id) : null;
  await recordUndoItemInside(db, {
    action,
    targetType: "transaction",
    targetId: id,
    label,
    payload: { transaction, debtPayment }
  });
}

export async function captureTransactionCreateUndoInside(db: DbExecutor, ids: number[], label: string) {
  if (ids.length === 0) return;
  await recordUndoItemInside(db, {
    action: "create",
    targetType: ids.length === 1 ? "transaction" : "transaction_batch",
    targetId: ids.length === 1 ? ids[0] : null,
    label,
    payload: { transactionIds: ids }
  });
}

export async function captureDebtUndoInside(db: DbExecutor, action: "update" | "delete", id: number, label: string) {
  const debt = await getDebtSnapshotInside(db, id);
  if (!debt) return;
  const transactions = await getDebtTransactionSnapshotsInside(db, id);
  const debtPayments = await getDebtPaymentSnapshotsInside(db, id);
  await recordUndoItemInside(db, {
    action,
    targetType: "debt",
    targetId: id,
    label,
    payload: { debt, transactions, debtPayments }
  });
}

export async function captureDebtPaymentUndoInside(db: DbExecutor, action: "update" | "delete", id: number, label: string) {
  const debtPayment = await getDebtPaymentSnapshotInside(db, id);
  if (!debtPayment) return;
  const transactions = await db.getAllAsync<TransactionSnapshot>("SELECT * FROM transactions WHERE debt_payment_id = ? ORDER BY id", [id]);
  await recordUndoItemInside(db, {
    action,
    targetType: "debt_payment",
    targetId: id,
    label,
    payload: { debtPayment, transactions }
  });
}

export async function captureDebtCreateUndoInside(db: DbExecutor, id: number, label: string) {
  await recordUndoItemInside(db, {
    action: "create",
    targetType: "debt",
    targetId: id,
    label,
    payload: { debtIds: [id] }
  });
}

export async function recordUndoItemInside(db: DbExecutor, item: UndoInsert) {
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO undo_items (action, target_type, target_id, label, payload, created_at, undone_at)
     VALUES (?, ?, ?, ?, ?, ?, NULL)`,
    [item.action, item.targetType, item.targetId, item.label, JSON.stringify(item.payload), now]
  );
  await db.runAsync(
    `DELETE FROM undo_items
     WHERE undone_at IS NULL
       AND id NOT IN (
         SELECT id FROM undo_items
         WHERE undone_at IS NULL
         ORDER BY created_at DESC, id DESC
         LIMIT 10
       )`
  );
}

async function getTransactionSnapshotInside(db: DbExecutor, id: number) {
  return db.getFirstAsync<TransactionSnapshot>("SELECT * FROM transactions WHERE id = ?", [id]);
}

async function getDebtSnapshotInside(db: DbExecutor, id: number) {
  return db.getFirstAsync<DebtSnapshot>("SELECT * FROM debts WHERE id = ?", [id]);
}

async function getDebtTransactionSnapshotsInside(db: DbExecutor, debtId: number) {
  return db.getAllAsync<TransactionSnapshot>(
    "SELECT * FROM transactions WHERE debt_id = ? OR debt_payment_id IN (SELECT id FROM debt_payments WHERE debt_id = ?) ORDER BY id",
    [debtId, debtId]
  );
}

async function getDebtPaymentSnapshotInside(db: DbExecutor, id: number) {
  return db.getFirstAsync<DebtPaymentSnapshot>("SELECT * FROM debt_payments WHERE id = ?", [id]);
}

async function getDebtPaymentSnapshotsInside(db: DbExecutor, debtId: number) {
  return db.getAllAsync<DebtPaymentSnapshot>("SELECT * FROM debt_payments WHERE debt_id = ? ORDER BY id", [debtId]);
}

/** Writes a snapshot back (insert or overwrite by id), using only columns the table still has. */
async function restoreRowInside(db: DbExecutor, table: "transactions" | "debts" | "debt_payments" | "counterparties", row: RowSnapshot) {
  const existing = new Set((await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`)).map((column) => column.name));
  const columns = Object.keys(row).filter((column) => existing.has(column));
  if (!columns.includes("id")) return;
  const values = columns.map((column) => {
    const value = row[column];
    return value === undefined ? null : (value as string | number | null);
  });
  await db.runAsync(
    `INSERT INTO ${table} (${columns.join(", ")})
     VALUES (${columns.map(() => "?").join(", ")})
     ON CONFLICT(id) DO UPDATE SET ${columns
       .filter((column) => column !== "id")
       .map((column) => `${column} = excluded.${column}`)
       .join(", ")}`,
    values
  );
}

function cleanupKey(type: CleanupRecordType, id: number) {
  return `${type}:${id}`;
}

function formatSigned(amount: number) {
  return `${amount >= 0 ? "+" : "-"}${formatVnd(Math.abs(amount))}`;
}
