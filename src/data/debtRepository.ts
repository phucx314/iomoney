import {
  Counterparty,
  CounterpartyType,
  Debt,
  DebtDirection,
  DebtDraft,
  DebtKind,
  DebtPayment,
  DebtPaymentDraft,
  DebtPaymentHistory,
  DebtStatus,
  DebtSummary,
  OverpaymentChoice
} from "../domain/types";
import { database } from "./database";
import {
  captureDebtCreateUndoInside,
  captureDebtPaymentUndoInside,
  captureDebtUndoInside,
  captureTransactionCreateUndoInside,
  recordUndoItemInside,
  snapshotDebtInside,
  TransactionSnapshot
} from "./maintenanceRepository";
import { getSetting, setSetting } from "./settingsRepository";
import {
  parseSavedGroups,
  planSplitEdit,
  renameSavedGroup,
  SavedGroupProblem,
  SavedSplitGroup,
  samePerson,
  SplitEdit,
  SplitEditBlock,
  splitDebt,
  splitIncludesMe,
  SplitMember,
  SplitProblem,
  withoutSavedGroup,
  withSavedGroup
} from "../domain/debtSplit";
import { NOTE_CANDIDATE_LIMIT, rankNoteSuggestions } from "../domain/noteSuggest";
import { pickerDateToCsvDate } from "../shared/date";
import { formatVnd } from "../shared/format";
import { t } from "../i18n";

const todayCsvDate = () => pickerDateToCsvDate(new Date());

/**
 * Debts.
 *
 * Two kinds:
 * - cash: money changed hands when the debt was made. One "debt" ledger row (debt_id set)
 *   moves the account; every payment is one more "debt" row the other way. None of
 *   it is income or expense.
 * - deferred ("note it now, pay later"): nothing is in the ledger until a payment. Each
 *   payment is one real expense (I owe them) or income (they owe me) row in the debt's
 *   category, on the day it is paid.
 *
 * Every payment has exactly one ledger row (transactions.debt_payment_id), except legacy
 * payments carried over from older versions that never had one.
 * Status is worked out from what is paid; it is never stored.
 */

export const DEBT_CATEGORY = "Debt";
const EPSILON = 0.000001;

type Db = Awaited<ReturnType<typeof database>>;

type DbCounterparty = {
  id: number;
  uid: string;
  name: string;
  type: CounterpartyType;
  phone: string;
  email?: string | null;
  other_emails?: string | null;
  contact_id?: string | null;
  avatar_uri?: string | null;
  contact_synced_at?: string | null;
  last_reminded_at?: string | null;
  note: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type DbDebt = {
  id: number;
  uid: string;
  counterparty_id: number;
  counterparty_uid?: string;
  direction: DebtDirection;
  kind: DebtKind;
  principal: number;
  category: string | null;
  account: string | null;
  date: string;
  due_date: string;
  note: string;
  amount_uncertain?: number | null;
  group_id?: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type DbDebtSummary = DbDebt & {
  counterparty_name: string;
  counterparty_type: CounterpartyType;
  paid_amount: number | null;
  payment_count: number | null;
  legacy_payment_count: number | null;
};

type DbPayment = {
  id: number;
  uid: string;
  debt_id: number;
  debt_uid?: string;
  amount: number;
  date: string;
  note: string;
  account: string;
  legacy: number;
  transaction_id: number | null;
  transaction_uid: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

/** Thrown when a payment is larger than what is still owed and no choice was given. */
export class OverpaymentError extends Error {
  constructor(
    public readonly remaining: number,
    public readonly extra: number
  ) {
    super(t("This is {{amount}} more than what is still owed.", { amount: extra }));
    this.name = "OverpaymentError";
  }
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

export async function listCounterparties(): Promise<Counterparty[]> {
  const db = await database();
  const rows = await db.getAllAsync<DbCounterparty>(
    "SELECT * FROM counterparties WHERE deleted_at IS NULL ORDER BY updated_at DESC, name COLLATE NOCASE"
  );
  return rows.map(fromCounterpartyDb);
}

const SUMMARY_SELECT = `
  SELECT
    d.*,
    c.uid AS counterparty_uid,
    c.name AS counterparty_name,
    c.type AS counterparty_type,
    COALESCE(SUM(p.amount), 0) AS paid_amount,
    COUNT(p.id) AS payment_count,
    COALESCE(SUM(p.legacy), 0) AS legacy_payment_count
  FROM debts d
  JOIN counterparties c ON c.id = d.counterparty_id
  LEFT JOIN debt_payments p ON p.debt_id = d.id AND p.deleted_at IS NULL`;

export async function listDebtSummaries(): Promise<DebtSummary[]> {
  const db = await database();
  const rows = await db.getAllAsync<DbDebtSummary>(
    `${SUMMARY_SELECT}
     WHERE d.deleted_at IS NULL AND c.deleted_at IS NULL
     GROUP BY d.id
     ORDER BY CASE WHEN d.principal - COALESCE(SUM(p.amount), 0) <= 0.000001 THEN 1 ELSE 0 END, d.updated_at DESC`
  );
  return rows.map(fromDebtSummaryDb);
}

export async function getDebtSummary(debtId: number): Promise<DebtSummary | null> {
  const db = await database();
  return getDebtSummaryInside(db, debtId);
}

async function getDebtSummaryInside(db: Db, debtId: number): Promise<DebtSummary | null> {
  const row = await db.getFirstAsync<DbDebtSummary>(`${SUMMARY_SELECT} WHERE d.id = ? GROUP BY d.id`, [debtId]);
  return row && row.id ? fromDebtSummaryDb(row) : null;
}

export async function listDebtPaymentHistory(): Promise<DebtPaymentHistory[]> {
  const db = await database();
  const rows = await db.getAllAsync<DbPayment>(
    `SELECT p.*,
       (SELECT t.id FROM transactions t WHERE t.debt_payment_id = p.id AND t.deleted_at IS NULL ORDER BY t.id LIMIT 1) AS transaction_id,
       (SELECT t.uid FROM transactions t WHERE t.debt_payment_id = p.id AND t.deleted_at IS NULL ORDER BY t.id LIMIT 1) AS transaction_uid
     FROM debt_payments p
     WHERE p.deleted_at IS NULL
     ORDER BY substr(p.date, 7, 4) || '-' || substr(p.date, 4, 2) || '-' || substr(p.date, 1, 2) DESC, p.id DESC`
  );
  return rows.map(fromPaymentDb);
}

/** Like `listNoteSuggestions`, from debt and payment notes. */
export async function listDebtPaymentNoteSuggestions(query: string): Promise<string[]> {
  const db = await database();
  const trimmed = query.trim();
  if (!trimmed) return [];
  const rows = await db.getAllAsync<{ note: string; latest_at: string }>(
    `SELECT note, MAX(updated_at) AS latest_at
     FROM (
       SELECT note, updated_at FROM debt_payments WHERE deleted_at IS NULL AND note <> ''
       UNION ALL
       SELECT note, updated_at FROM debts WHERE deleted_at IS NULL AND note <> ''
     )
     GROUP BY note
     ORDER BY note LIKE ? DESC, latest_at DESC
     LIMIT ?`,
    [`%${trimmed}%`, NOTE_CANDIDATE_LIMIT]
  );
  rows.sort((a, b) => (a.latest_at < b.latest_at ? 1 : a.latest_at > b.latest_at ? -1 : 0));
  return rankNoteSuggestions(trimmed, rows.map((row) => row.note));
}

// ---------------------------------------------------------------------------
// Debts
// ---------------------------------------------------------------------------

export async function createDebt(draft: DebtDraft): Promise<number> {
  const db = await database();
  const now = new Date().toISOString();
  validateDebtDraft(draft);
  let debtId = 0;
  await db.withTransactionAsync(async () => {
    const counterpartyId = draft.counterpartyId ?? (await createCounterpartyInside(db, draft.newCounterpartyName, draft.newCounterpartyType, now));
    debtId = await insertDebtInside(db, {
      counterpartyId,
      direction: draft.direction,
      kind: draft.kind,
      principal: Math.abs(draft.amount),
      category: draft.kind === "deferred" ? draft.category.trim() : null,
      account: draft.kind === "cash" ? draft.account.trim() || "Cash" : null,
      date: draft.date || todayCsvDate(),
      dueDate: draft.dueDate,
      note: draft.note.trim(),
      amountUncertain: Boolean(draft.amountUncertain),
      now
    });
    await captureDebtCreateUndoInside(db, debtId, draft.direction === "they_owe_me" ? t("Added money owed to you") : t("Added money you owe"));
  });
  return debtId;
}

/** What a split debt cannot be saved with, said as the form says it. */
export function splitProblemText(problem: SplitProblem) {
  if (problem === "empty") return t("Enter the total and choose at least two people.");
  if (problem === "over") return t("The set amounts are more than the total.");
  if (problem === "short") return t("The amounts add up to less than the total.");
  if (problem === "zero") return t("Everyone's part must be more than zero.");
  return "";
}

export type DebtGroupSaved = { groupId: string; debtIds: number[]; counterpartyIds: number[] };

/**
 * Splits one amount between several people: one debt each, sharing a group id, all in ONE
 * transaction (any error saves none). Each debt is then a debt like any other: reminded, paid in
 * parts and settled on its own.
 *
 * Money moved now (cash): each debt writes its own opening row, as a debt on its own does, so the
 * rows add up to exactly what the others owe; when I am in, my part is one expense row in the same
 * account. Together that is the total that left the account, counted once.
 */
export async function createDebtGroup(draft: DebtDraft): Promise<DebtGroupSaved> {
  const db = await database();
  const now = new Date().toISOString();
  const { split, total, shares, mine, myRow, account, date } = checkSplitDraft(draft);

  const groupId = makeUid("group");
  const debtIds: number[] = [];
  const counterpartyIds: number[] = [];
  await db.withTransactionAsync(async () => {
    for (const [index, person] of split.people.entries()) {
      const counterpartyId = await splitPersonIdInside(db, person, counterpartyIds, now);
      counterpartyIds.push(counterpartyId);
      debtIds.push(
        await insertDebtInside(db, {
          counterpartyId,
          direction: draft.direction,
          kind: draft.kind,
          principal: shares[index],
          category: draft.kind === "deferred" ? draft.category.trim() : null,
          account: draft.kind === "cash" ? account : null,
          date,
          dueDate: draft.dueDate,
          note: draft.note.trim(),
          groupId,
          now
        })
      );
    }
    const transactionIds: number[] = [];
    if (myRow) transactionIds.push(await insertMyPartInside(db, groupId, { note: draft.note, amount: mine, category: split.myCategory, account, date, now }));
    // One undo takes back the whole split.
    await recordUndoItemInside(db, {
      action: "create",
      targetType: "debt",
      targetId: debtIds[0],
      label: t("Split {{amount}} between {{count}} people", { amount: formatVnd(total), count: debtIds.length }),
      payload: { debtIds, transactionIds }
    });
  });
  if (split.saveAs.trim()) await saveSplitGroup({ name: split.saveAs, counterpartyIds });
  return { groupId, debtIds, counterpartyIds };
}

/** A split as the form sends it, checked: who pays what, and whether my part is an expense row. */
function checkSplitDraft(draft: DebtDraft) {
  const split = draft.split;
  if (!split) throw new Error(splitProblemText("empty"));
  const total = Math.round(Math.abs(draft.amount));
  if (draft.kind === "deferred" && !draft.category.trim()) throw new Error(t("Choose a category: it is what each payment counts as."));
  const includeMe = splitIncludesMe(split, draft.direction);
  const { shares, mine, problem } = splitDebt(total, split.people, includeMe, split.mode);
  if (problem) throw new Error(splitProblemText(problem));
  const myRow = includeMe && draft.kind === "cash" && mine > 0;
  if (myRow && !split.myCategory.trim()) throw new Error(t("Choose what your part counts as."));
  split.people.forEach((person, index) => {
    if (!person.counterpartyId && !person.name.trim()) throw new Error(t("Choose who this debt is with."));
    if (split.people.findIndex((other) => samePerson(other, person)) !== index) throw new Error(t("{{name}} is in the list twice.", { name: person.name.trim() }));
  });
  return { split, total, shares, mine, myRow, account: draft.account.trim() || "Cash", date: draft.date || todayCsvDate() };
}

/** A person of a split: someone in the contact book, or a new name added now. */
async function splitPersonIdInside(db: Db, person: { counterpartyId: number | null; name: string }, taken: number[], now: string) {
  const counterpartyId = person.counterpartyId ?? (await createCounterpartyInside(db, person.name, "person", now));
  // A typed name may be someone already in the list.
  if (taken.includes(counterpartyId)) throw new Error(t("{{name}} is in the list twice.", { name: person.name.trim() }));
  return counterpartyId;
}

/** Marks my part's expense row as the split's, so editing the split finds it (kept in backups). */
function myPartMarker(groupId: string) {
  return `split:${groupId}`;
}

async function insertMyPartInside(db: Db, groupId: string, row: { note: string; amount: number; category: string; account: string; date: string; now: string }) {
  const result = await db.runAsync(
    `INSERT INTO transactions
       (uid, external_id, note, amount, category, report_group, account, currency, date, event, exclude_report, important, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, 'expense', ?, 'VND', ?, '', 0, 0, ?, ?, NULL)`,
    [makeUid("tx"), myPartMarker(groupId), row.note.trim() || t("My part"), -row.amount, row.category.trim(), row.account, row.date, row.now, row.now]
  );
  return Number(result.lastInsertRowId);
}

type DbMyPart = { id: number; amount: number; category: string };

/**
 * My part's expense row of a split, if there is one. Splits saved before the row was marked are
 * found by what they share: made in the same moment as the split's first debt, same account.
 */
async function findMyPartInside(db: Db, groupId: string): Promise<DbMyPart | null> {
  const marked = await db.getFirstAsync<DbMyPart>("SELECT id, amount, category FROM transactions WHERE external_id = ? AND deleted_at IS NULL ORDER BY id LIMIT 1", [myPartMarker(groupId)]);
  if (marked) return marked;
  return db.getFirstAsync<DbMyPart>(
    `SELECT t.id, t.amount, t.category FROM transactions t
     JOIN debts d ON d.id = (SELECT id FROM debts WHERE group_id = ? ORDER BY id LIMIT 1)
     WHERE t.deleted_at IS NULL AND t.debt_id IS NULL AND t.debt_payment_id IS NULL AND t.transfer_id IS NULL
       AND t.report_group = 'expense' AND t.external_id IS NULL
       AND d.kind = 'cash' AND t.created_at = d.created_at AND t.account = d.account
     ORDER BY t.id LIMIT 1`,
    [groupId]
  );
}

async function splitMembersInside(db: Db, groupId: string): Promise<{ members: SplitMember[]; debts: DebtSummary[] }> {
  const ids = await db.getAllAsync<{ id: number }>("SELECT id FROM debts WHERE group_id = ? AND deleted_at IS NULL ORDER BY id", [groupId]);
  const debts: DebtSummary[] = [];
  for (const { id } of ids) {
    const debt = await getDebtSummaryInside(db, id);
    if (debt) debts.push(debt);
  }
  return {
    debts,
    members: debts.map((debt) => ({ debtId: debt.id, counterpartyId: debt.counterpartyId, name: debt.counterpartyName, principal: debt.principal, paid: debt.paidAmount }))
  };
}

/** A saved split as "Edit split" opens it: its debts, what each paid, and my part. */
export async function loadSplitEdit(groupId: string): Promise<{ edit: SplitEdit; myCategory: string } | null> {
  if (!groupId) return null;
  const db = await database();
  const { members } = await splitMembersInside(db, groupId);
  if (members.length === 0) return null;
  const myPart = await findMyPartInside(db, groupId);
  return { edit: { groupId, members, myPart: myPart ? Math.abs(myPart.amount) : 0 }, myCategory: myPart?.category ?? "" };
}

/** Why an edited split cannot be saved, in one sentence. */
export function splitEditBlockText(block: SplitEditBlock) {
  if (!block) return "";
  if (block.reason === "paid_removed") return t("{{name}} has already paid {{amount}}, so they stay in the split.", { name: block.name, amount: formatVnd(block.paid) });
  return t("{{name}} has already paid {{amount}}, so their part cannot be less.", { name: block.name, amount: formatVnd(block.paid) });
}

/**
 * Saves an edited split in ONE transaction: the debts that stay get their new part and the shared
 * details (note, dates, category or account), new people get a debt in the group, people taken
 * out lose theirs (only if they paid nothing), and my part's expense row follows my part. One
 * Undo puts it all back.
 */
export async function updateDebtGroup(draft: DebtDraft): Promise<{ debtIds: number[] }> {
  const db = await database();
  const now = new Date().toISOString();
  const groupId = draft.split?.edit?.groupId;
  if (!groupId) throw new Error(t("Debt not found."));
  const { split, total, shares, mine, myRow, account, date } = checkSplitDraft(draft);
  const category = draft.kind === "deferred" ? draft.category.trim() : null;
  const debtIds: number[] = [];
  const counterpartyIds: number[] = [];

  await db.withTransactionAsync(async () => {
    const { members, debts } = await splitMembersInside(db, groupId);
    if (debts.length === 0) throw new Error(t("Debt not found."));
    const paidSome = debts.some((debt) => debt.paymentCount > 0);
    if (paidSome && debts.some((debt) => debt.kind !== draft.kind)) throw new Error(t("This debt already has payments, so its kind cannot change."));
    if (paidSome && debts.some((debt) => debt.direction !== draft.direction)) throw new Error(t("This debt already has payments, so its direction cannot change."));
    const plan = planSplitEdit(members, split.people, shares);
    if (plan.block) throw new Error(splitEditBlockText(plan.block));

    // As it was, for Undo: every debt of the split (with its rows) and my part's row.
    const debtSnapshots = [];
    for (const debt of debts) {
      const snapshot = await snapshotDebtInside(db, debt.id);
      if (snapshot) debtSnapshots.push(snapshot);
    }
    const myPart = await findMyPartInside(db, groupId);
    const transactionSnapshots = myPart ? await db.getAllAsync<TransactionSnapshot>("SELECT * FROM transactions WHERE id = ?", [myPart.id]) : [];

    for (const { debtId, principal } of plan.keep) {
      await db.runAsync(
        `UPDATE debts
         SET direction = ?, kind = ?, principal = ?, category = ?, account = ?, date = ?, due_date = ?, note = ?, updated_at = ?
         WHERE id = ?`,
        [draft.direction, draft.kind, principal, category, draft.kind === "cash" ? account : null, date, draft.dueDate, draft.note.trim(), now, debtId]
      );
      if (draft.kind === "cash") await writeOpeningRowInside(db, debtId, now);
      else await db.runAsync("UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE debt_id = ? AND deleted_at IS NULL", [now, now, debtId]);
      await refreshPaymentRowsInside(db, debtId, now);
      debtIds.push(debtId);
      counterpartyIds.push(members.find((member) => member.debtId === debtId)!.counterpartyId);
    }
    for (const debtId of plan.remove) {
      await db.runAsync("UPDATE debts SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, debtId]);
      await db.runAsync("UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE debt_id = ? AND deleted_at IS NULL", [now, now, debtId]);
    }
    const addedIds: number[] = [];
    for (const { person, principal } of plan.add) {
      const counterpartyId = await splitPersonIdInside(db, person, counterpartyIds, now);
      counterpartyIds.push(counterpartyId);
      const debtId = await insertDebtInside(db, {
        counterpartyId,
        direction: draft.direction,
        kind: draft.kind,
        principal,
        category,
        account: draft.kind === "cash" ? account : null,
        date,
        dueDate: draft.dueDate,
        note: draft.note.trim(),
        groupId,
        now
      });
      addedIds.push(debtId);
      debtIds.push(debtId);
    }

    // My part's expense row follows my part: changed, gone, or new.
    const createdIds: number[] = [];
    if (myPart && myRow) {
      await db.runAsync("UPDATE transactions SET external_id = ?, note = ?, amount = ?, category = ?, account = ?, date = ?, updated_at = ? WHERE id = ?", [
        myPartMarker(groupId),
        draft.note.trim() || t("My part"),
        -mine,
        split.myCategory.trim() || myPart.category,
        account,
        date,
        now,
        myPart.id
      ]);
    } else if (myPart) {
      await db.runAsync("UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, myPart.id]);
    } else if (myRow) {
      createdIds.push(await insertMyPartInside(db, groupId, { note: draft.note, amount: mine, category: split.myCategory, account, date, now }));
    }

    await recordUndoItemInside(db, {
      action: "update",
      targetType: "debt_batch",
      targetId: null,
      label: t("Edited split {{amount}} between {{count}} people", { amount: formatVnd(total), count: debtIds.length }),
      payload: { debtSnapshots, debtIds: addedIds, transactionIds: createdIds, transactionSnapshots }
    });
  });
  if (split.saveAs.trim()) await saveSplitGroup({ name: split.saveAs, counterpartyIds });
  return { debtIds };
}

const SPLIT_GROUPS_SETTING = "debtSplitGroups";

/** Saved groups of people ("Room 4B"), newest first. */
export async function listSplitGroups(): Promise<SavedSplitGroup[]> {
  return parseSavedGroups(await getSetting(SPLIT_GROUPS_SETTING));
}

export async function saveSplitGroup(group: SavedSplitGroup) {
  await setSetting(SPLIT_GROUPS_SETTING, JSON.stringify(withSavedGroup(await listSplitGroups(), group)));
}

export async function deleteSplitGroup(name: string) {
  await setSetting(SPLIT_GROUPS_SETTING, JSON.stringify(withoutSavedGroup(await listSplitGroups(), name)));
}

/** Renames a saved group; a name another group already has is refused. */
export async function renameSplitGroup(from: string, to: string) {
  const { groups, problem } = renameSavedGroup(await listSplitGroups(), from, to);
  if (problem) throw new Error(savedGroupProblemText(problem, to));
  await setSetting(SPLIT_GROUPS_SETTING, JSON.stringify(groups));
}

export function savedGroupProblemText(problem: SavedGroupProblem, name: string) {
  if (problem === "empty") return t("Enter a name for the group.");
  if (problem === "taken") return t("There is already a group called {{name}}.", { name: name.trim() });
  if (problem === "missing") return t("This group is no longer saved.");
  return "";
}

export async function insertDebtInside(
  db: Db,
  debt: {
    counterpartyId: number;
    direction: DebtDirection;
    kind: DebtKind;
    principal: number;
    category: string | null;
    account: string | null;
    date: string;
    dueDate: string;
    note: string;
    amountUncertain?: boolean;
    groupId?: string;
    now: string;
  }
) {
  const result = await db.runAsync(
    `INSERT INTO debts
       (uid, counterparty_id, direction, kind, principal, category, account, date, due_date, note, amount_uncertain, group_id, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    [
      makeUid("debt"),
      debt.counterpartyId,
      debt.direction,
      debt.kind,
      debt.principal,
      debt.category,
      debt.account,
      debt.date,
      debt.dueDate,
      debt.note,
      debt.amountUncertain ? 1 : 0,
      debt.groupId ?? "",
      debt.now,
      debt.now
    ]
  );
  const debtId = Number(result.lastInsertRowId);
  if (debt.kind === "cash") await writeOpeningRowInside(db, debtId, debt.now);
  return debtId;
}

/**
 * Edits a debt. Rules:
 * - The amount can never go below what is already paid.
 * - Kind and direction cannot change once there is a payment.
 * - A new category is applied to the ledger rows of the payments made so far.
 */
export async function updateDebt(debtId: number, draft: DebtDraft): Promise<void> {
  const db = await database();
  const now = new Date().toISOString();
  validateDebtDraft(draft);
  await db.withTransactionAsync(async () => {
    const existing = await getDebtSummaryInside(db, debtId);
    if (!existing || existing.deletedAt) throw new Error(t("Debt not found."));
    const principal = Math.abs(draft.amount);
    if (principal + EPSILON < existing.paidAmount) {
      throw new Error(t("The amount cannot be less than what is already paid ({{amount}}).", { amount: formatVnd(existing.paidAmount) }));
    }
    if (existing.paymentCount > 0 && draft.kind !== existing.kind) throw new Error(t("This debt already has payments, so its kind cannot change."));
    if (existing.paymentCount > 0 && draft.direction !== existing.direction) throw new Error(t("This debt already has payments, so its direction cannot change."));

    await captureDebtUndoInside(db, "update", debtId, t("Edited debt"));
    const counterpartyId = draft.counterpartyId ?? (await createCounterpartyInside(db, draft.newCounterpartyName, draft.newCounterpartyType, now));
    const category = draft.kind === "deferred" ? draft.category.trim() : null;
    await db.runAsync(
      `UPDATE debts
       SET counterparty_id = ?, direction = ?, kind = ?, principal = ?, category = ?, account = ?, date = ?, due_date = ?, note = ?, amount_uncertain = ?, updated_at = ?
       WHERE id = ?`,
      [
        counterpartyId,
        draft.direction,
        draft.kind,
        principal,
        category,
        draft.kind === "cash" ? draft.account.trim() || "Cash" : null,
        draft.date || todayCsvDate(),
        draft.dueDate,
        draft.note.trim(),
        draft.amountUncertain ? 1 : 0,
        now,
        debtId
      ]
    );

    if (draft.kind === "cash") {
      await writeOpeningRowInside(db, debtId, now);
    } else {
      // Pay-later debts have no opening row (switching from cash with no payments yet).
      await db.runAsync("UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE debt_id = ? AND deleted_at IS NULL", [now, now, debtId]);
    }
    // Payment rows follow the debt: category (pay-later) and who it is with.
    await refreshPaymentRowsInside(db, debtId, now);
  });
}

/**
 * Deletes a debt and its payments (to Trash). Their ledger rows are kept unless
 * `deleteLedgerRows` is true: money that really moved stays in the books by default.
 */
export async function deleteDebt(debtId: number, deleteLedgerRows = false): Promise<void> {
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await captureDebtUndoInside(db, "delete", debtId, t("Deleted debt"));
    await db.runAsync("UPDATE debts SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, debtId]);
    if (deleteLedgerRows) {
      await db.runAsync(
        `UPDATE transactions SET deleted_at = ?, updated_at = ?
         WHERE deleted_at IS NULL
           AND (debt_id = ? OR debt_payment_id IN (SELECT id FROM debt_payments WHERE debt_id = ?))`,
        [now, now, debtId, debtId]
      );
    }
    await db.runAsync("UPDATE debt_payments SET deleted_at = ?, updated_at = ? WHERE debt_id = ? AND deleted_at IS NULL", [now, now, debtId]);
  });
}

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

/**
 * Records (or edits) a payment and its one ledger row.
 *
 * A payment larger than what is still owed throws OverpaymentError unless `overpayment`
 * says what to do with the extra:
 * - new_debt: the extra becomes a new cash debt the other way (the person now owes back).
 * - extra_flow: the extra is a plain expense / income row in the debt's category.
 * - drop: only what is owed is recorded.
 */
export async function recordDebtPayment(draft: DebtPaymentDraft, overpayment?: OverpaymentChoice): Promise<number> {
  const db = await database();
  const now = new Date().toISOString();
  const requested = Math.abs(draft.amount);
  if (!Number.isFinite(requested) || requested <= 0) throw new Error(t("Payment amount must be more than zero."));
  let paymentId = 0;

  await db.withTransactionAsync(async () => {
    const debt = await getDebtSummaryInside(db, draft.debtId);
    if (!debt || debt.deletedAt) throw new Error(t("Debt not found."));
    const existing = draft.id
      ? await db.getFirstAsync<{ id: number; amount: number; legacy: number }>(
          "SELECT id, amount, legacy FROM debt_payments WHERE id = ? AND debt_id = ? AND deleted_at IS NULL",
          [draft.id, debt.id]
        )
      : null;
    const remaining = debt.principal - (debt.paidAmount - (existing?.amount ?? 0));
    let amount = requested;
    const extra = requested - remaining;
    if (debt.amountUncertain) {
      // The amount was only an estimate (or unknown): a payment above it is what was owed, so
      // the debt grows to what has been paid instead of asking about an "overpayment".
      if (extra > EPSILON) {
        await db.runAsync("UPDATE debts SET principal = ?, updated_at = ? WHERE id = ?", [debt.principal + extra, now, debt.id]);
        if (debt.kind === "cash") await writeOpeningRowInside(db, debt.id, now);
      }
    } else if (remaining <= EPSILON) {
      throw new Error(t("This debt is already fully paid."));
    } else if (extra > EPSILON) {
      if (!overpayment) throw new OverpaymentError(remaining, extra);
      amount = remaining;
    }
    const date = draft.date || todayCsvDate();
    const account = draft.account.trim() || debt.account || "Cash";

    if (existing) {
      await captureDebtPaymentUndoInside(db, "update", existing.id, t("Edited debt payment"));
      // Editing a legacy payment keeps it out of the ledger; "Add to ledger" is its own choice.
      await db.runAsync("UPDATE debt_payments SET amount = ?, date = ?, account = ?, note = ?, updated_at = ? WHERE id = ?", [
        amount,
        date,
        account,
        draft.note.trim(),
        now,
        existing.id
      ]);
      paymentId = existing.id;
    } else {
      const result = await db.runAsync(
        `INSERT INTO debt_payments (uid, debt_id, amount, date, account, note, legacy, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, NULL)`,
        [makeUid("pay"), debt.id, amount, date, account, draft.note.trim(), now, now]
      );
      paymentId = Number(result.lastInsertRowId);
    }
    const transactionId = existing?.legacy === 1 ? null : await writePaymentRowInside(db, paymentId, now);
    if (!existing && transactionId) {
      await captureTransactionCreateUndoInside(db, [transactionId], debt.direction === "they_owe_me" ? t("Recorded money received") : t("Recorded debt payment"));
    }

    if (extra > EPSILON && overpayment === "new_debt") {
      const newDebtId = await insertDebtInside(db, {
        counterpartyId: debt.counterpartyId,
        direction: debt.direction === "they_owe_me" ? "i_owe_them" : "they_owe_me",
        kind: "cash",
        principal: extra,
        category: null,
        account,
        date,
        dueDate: "",
        note: t("Overpaid on {{debt}}", { debt: debt.note || t("a debt") }),
        now
      });
      await captureDebtCreateUndoInside(db, newDebtId, t("Added overpayment as new debt"));
    }
    if (extra > EPSILON && overpayment === "extra_flow") {
      const income = debt.direction === "they_owe_me";
      const result = await db.runAsync(
        `INSERT INTO transactions
           (uid, external_id, note, amount, category, report_group, account, currency, date, event, exclude_report, important, created_at, updated_at, deleted_at)
         VALUES (?, NULL, ?, ?, ?, ?, ?, 'VND', ?, '', 0, 0, ?, ?, NULL)`,
        [
          makeUid("tx"),
          `${t("Extra on top of debt payment")} · ${debt.counterpartyName}`,
          income ? extra : -extra,
          debt.category || "Other",
          income ? "income" : "expense",
          account,
          date,
          now,
          now
        ]
      );
      await captureTransactionCreateUndoInside(db, [Number(result.lastInsertRowId)], t("Added extra payment"));
    }
  });
  return paymentId;
}

/**
 * A payment saved by an older version without a ledger row: the user taps "Add to ledger"
 * on it. Its row follows the debt's kind, like any new payment.
 */
export async function addLegacyPaymentToLedger(paymentId: number) {
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const payment = await db.getFirstAsync<{ id: number; legacy: number }>("SELECT id, legacy FROM debt_payments WHERE id = ? AND deleted_at IS NULL", [paymentId]);
    if (!payment) throw new Error(t("Payment not found."));
    if (payment.legacy !== 1) return;
    await captureDebtPaymentUndoInside(db, "update", paymentId, t("Added old payment to ledger"));
    await addLegacyPaymentToLedgerInside(db, paymentId, now);
  });
}

/**
 * The "Add to ledger" step itself, without its own Undo entry (the caller records one):
 * the payment stops being legacy and gets its ledger row by the debt's kind
 * (cash: debt repayment; pay later: expense / income in the debt's category).
 * Returns false when the payment is not a live legacy payment.
 */
export async function addLegacyPaymentToLedgerInside(db: Db, paymentId: number, now: string) {
  const payment = await db.getFirstAsync<{ legacy: number }>("SELECT legacy FROM debt_payments WHERE id = ? AND deleted_at IS NULL", [paymentId]);
  if (!payment || payment.legacy !== 1) return false;
  await db.runAsync("UPDATE debt_payments SET legacy = 0, updated_at = ? WHERE id = ?", [now, paymentId]);
  await writePaymentRowInside(db, paymentId, now);
  return true;
}

/** Deletes payments and their ledger rows (to Trash; Undo brings both back). */
export async function deleteDebtPayments(paymentIds: number[]): Promise<void> {
  const ids = [...new Set(paymentIds.filter((id) => Number.isInteger(id) && id > 0))];
  if (ids.length === 0) return;
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await deleteDebtPaymentsInside(db, ids, now);
  });
}

/** Used both here and when a payment's ledger row is deleted from the ledger. */
export async function deleteDebtPaymentsInside(db: Db, ids: number[], now: string) {
  for (const id of ids) {
    const payment = await db.getFirstAsync<{ id: number }>("SELECT id FROM debt_payments WHERE id = ? AND deleted_at IS NULL", [id]);
    if (!payment) continue;
    await captureDebtPaymentUndoInside(db, "delete", id, t("Deleted debt payment"));
    await db.runAsync("UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE debt_payment_id = ? AND deleted_at IS NULL", [now, now, id]);
    await db.runAsync("UPDATE debt_payments SET deleted_at = ?, updated_at = ? WHERE id = ?", [now, now, id]);
  }
}

/**
 * Pays off every open debt with one person in one go: one payment per debt for what is
 * left, all on the same day into the same account.
 */
export async function settleAllWithCounterparty(counterpartyId: number, date: string, account: string): Promise<number[]> {
  const debts = (await listDebtSummaries()).filter((debt) => debt.counterpartyId === counterpartyId && debt.remainingAmount > EPSILON);
  const paymentIds: number[] = [];
  for (const debt of debts) {
    paymentIds.push(await recordDebtPayment({ debtId: debt.id, amount: debt.remainingAmount, date, note: "", account }));
  }
  return paymentIds;
}

// ---------------------------------------------------------------------------
// Old debts (Review old data)
// ---------------------------------------------------------------------------

/**
 * An old debt where no money changed hands when it was made: it becomes "pay later".
 * Its opening "debt" row goes to Trash, and each payment row becomes a real expense
 * (I owed them) or income (they owed me) in `category`.
 */
export async function convertDebtToDeferred(debtId: number, category: string) {
  const db = await database();
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    const debt = await getDebtSummaryInside(db, debtId);
    if (!debt || debt.deletedAt) throw new Error(t("Debt not found."));
    await captureDebtUndoInside(db, "update", debtId, t("Changed old debt to pay later"));
    await convertDebtToDeferredInside(db, debtId, category, now);
  });
}

/**
 * convertDebtToDeferred without its own Undo entry. Payments that already have a ledger row
 * are re-derived; legacy payments (no row) are left as they are: adding them to the ledger is
 * the caller's choice, per payment (addLegacyPaymentToLedgerInside).
 */
export async function convertDebtToDeferredInside(db: Db, debtId: number, category: string, now: string) {
  const cleanCategory = category.trim();
  if (!cleanCategory) throw new Error(t("Choose a category."));
  await db.runAsync("UPDATE debts SET kind = 'deferred', category = ?, account = NULL, updated_at = ? WHERE id = ?", [cleanCategory, now, debtId]);
  await db.runAsync("UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE debt_id = ? AND deleted_at IS NULL", [now, now, debtId]);
  await refreshPaymentRowsInside(db, debtId, now);
}

/** Payments of a debt saved by an older version without a ledger row. */
export async function listLegacyPaymentsInside(db: Db, debtId: number): Promise<DebtPayment[]> {
  const rows = await db.getAllAsync<DbPayment>(
    "SELECT *, NULL AS transaction_id, NULL AS transaction_uid FROM debt_payments WHERE debt_id = ? AND deleted_at IS NULL AND legacy = 1 ORDER BY substr(date, 7, 4) || substr(date, 4, 2) || substr(date, 1, 2), id",
    [debtId]
  );
  return rows.map(fromPaymentDb);
}

// ---------------------------------------------------------------------------
// Ledger rows of debts
// ---------------------------------------------------------------------------

/** Creates or updates the "debt" row that opened a cash debt. */
async function writeOpeningRowInside(db: Db, debtId: number, now: string) {
  const debt = await db.getFirstAsync<DbDebt & { counterparty_name: string }>(
    "SELECT d.*, c.name AS counterparty_name FROM debts d JOIN counterparties c ON c.id = d.counterparty_id WHERE d.id = ?",
    [debtId]
  );
  if (!debt) return;
  const lent = debt.direction === "they_owe_me";
  const note = debt.note || (lent ? t("Lent to {{name}}", { name: debt.counterparty_name }) : t("Borrowed from {{name}}", { name: debt.counterparty_name }));
  const amount = lent ? -Math.abs(debt.principal) : Math.abs(debt.principal);
  const existing = await db.getFirstAsync<{ id: number }>(
    "SELECT id FROM transactions WHERE debt_id = ? ORDER BY deleted_at IS NULL DESC, id LIMIT 1",
    [debtId]
  );
  if (existing) {
    await db.runAsync(
      `UPDATE transactions
       SET note = ?, amount = ?, category = ?, report_group = 'debt', account = ?, currency = 'VND', date = ?, amount_uncertain = ?, updated_at = ?, deleted_at = NULL
       WHERE id = ?`,
      [note, amount, DEBT_CATEGORY, debt.account || "Cash", debt.date, debt.amount_uncertain ? 1 : 0, now, existing.id]
    );
    return;
  }
  await db.runAsync(
    `INSERT INTO transactions
       (uid, external_id, note, amount, category, report_group, debt_id, account, currency, date, event, exclude_report, important, amount_uncertain, created_at, updated_at, deleted_at)
     VALUES (?, NULL, ?, ?, ?, 'debt', ?, ?, 'VND', ?, '', 0, 0, ?, ?, ?, NULL)`,
    [makeUid("tx"), note, amount, DEBT_CATEGORY, debtId, debt.account || "Cash", debt.date, debt.amount_uncertain ? 1 : 0, now, now]
  );
}

/** What the one ledger row of a payment looks like, from its debt and the payment itself. */
function paymentRowFields(
  debt: { direction: DebtDirection; kind: DebtKind; category: string | null; counterparty_name: string },
  payment: { amount: number; note: string }
) {
  const received = debt.direction === "they_owe_me";
  const amount = received ? Math.abs(payment.amount) : -Math.abs(payment.amount);
  if (debt.kind === "cash") {
    return {
      amount,
      category: DEBT_CATEGORY,
      reportGroup: "debt",
      note: payment.note || (received ? t("Repaid by {{name}}", { name: debt.counterparty_name }) : t("Repaid to {{name}}", { name: debt.counterparty_name }))
    };
  }
  return {
    amount,
    category: debt.category || "Other",
    reportGroup: received ? "income" : "expense",
    note: payment.note || `${t("Debt payment")} · ${debt.counterparty_name}`
  };
}

/** Creates or updates the one ledger row of a payment. Returns its id. */
async function writePaymentRowInside(db: Db, paymentId: number, now: string) {
  const payment = await db.getFirstAsync<{ id: number; debt_id: number; amount: number; date: string; account: string; note: string }>(
    "SELECT id, debt_id, amount, date, account, note FROM debt_payments WHERE id = ?",
    [paymentId]
  );
  if (!payment) return null;
  const debt = await db.getFirstAsync<DbDebt & { counterparty_name: string }>(
    "SELECT d.*, c.name AS counterparty_name FROM debts d JOIN counterparties c ON c.id = d.counterparty_id WHERE d.id = ?",
    [payment.debt_id]
  );
  if (!debt) return null;
  const fields = paymentRowFields(debt, payment);
  const existing = await db.getFirstAsync<{ id: number }>(
    "SELECT id FROM transactions WHERE debt_payment_id = ? ORDER BY deleted_at IS NULL DESC, id LIMIT 1",
    [paymentId]
  );
  if (existing) {
    await db.runAsync(
      `UPDATE transactions
       SET note = ?, amount = ?, category = ?, report_group = ?, debt_id = NULL, account = ?, currency = 'VND', date = ?, updated_at = ?, deleted_at = NULL
       WHERE id = ?`,
      [fields.note, fields.amount, fields.category, fields.reportGroup, payment.account, payment.date, now, existing.id]
    );
    return existing.id;
  }
  const result = await db.runAsync(
    `INSERT INTO transactions
       (uid, external_id, note, amount, category, report_group, debt_payment_id, account, currency, date, event, exclude_report, important, created_at, updated_at, deleted_at)
     VALUES (?, NULL, ?, ?, ?, ?, ?, ?, 'VND', ?, '', 0, 0, ?, ?, NULL)`,
    [makeUid("tx"), fields.note, fields.amount, fields.category, fields.reportGroup, paymentId, payment.account, payment.date, now, now]
  );
  return Number(result.lastInsertRowId);
}

/** Re-derives the ledger rows of every non-legacy payment of a debt (after the debt changed). */
async function refreshPaymentRowsInside(db: Db, debtId: number, now: string) {
  const payments = await db.getAllAsync<{ id: number }>(
    `SELECT p.id FROM debt_payments p
     WHERE p.debt_id = ? AND p.deleted_at IS NULL
       AND EXISTS (SELECT 1 FROM transactions t WHERE t.debt_payment_id = p.id AND t.deleted_at IS NULL)`,
    [debtId]
  );
  for (const payment of payments) {
    const row = await db.getFirstAsync<{ id: number; note: string; amount: number; category: string; report_group: string }>(
      "SELECT id, note, amount, category, report_group FROM transactions WHERE debt_payment_id = ? AND deleted_at IS NULL",
      [payment.id]
    );
    if (!row) continue;
    const debt = await db.getFirstAsync<DbDebt & { counterparty_name: string }>(
      "SELECT d.*, c.name AS counterparty_name FROM debts d JOIN counterparties c ON c.id = d.counterparty_id WHERE d.id = ?",
      [debtId]
    );
    if (!debt) return;
    // Keep a note the user typed on the payment; only the derived parts change.
    const fields = paymentRowFields(debt, { amount: row.amount, note: "" });
    const userNote = isDerivedPaymentNote(row.note) ? fields.note : row.note;
    await db.runAsync("UPDATE transactions SET note = ?, amount = ?, category = ?, report_group = ?, updated_at = ? WHERE id = ?", [
      userNote,
      fields.amount,
      fields.category,
      fields.reportGroup,
      now,
      row.id
    ]);
  }
}

function isDerivedPaymentNote(note: string) {
  return /^(Repaid by |Repaid to |Debt payment · )/.test(note);
}

// ---------------------------------------------------------------------------
// Export / import
// ---------------------------------------------------------------------------

export async function allCounterpartiesForExport(): Promise<Counterparty[]> {
  const db = await database();
  const rows = await db.getAllAsync<DbCounterparty>("SELECT * FROM counterparties ORDER BY id");
  return rows.map(fromCounterpartyDb);
}

export async function allDebtsForExport(): Promise<Debt[]> {
  const db = await database();
  const rows = await db.getAllAsync<DbDebt>(
    `SELECT d.*, c.uid AS counterparty_uid
     FROM debts d
     JOIN counterparties c ON c.id = d.counterparty_id
     ORDER BY d.id`
  );
  return rows.map(fromDebtDb);
}

export async function allDebtPaymentsForExport(): Promise<DebtPayment[]> {
  const db = await database();
  const rows = await db.getAllAsync<DbPayment>(
    `SELECT p.*, d.uid AS debt_uid,
       (SELECT t.id FROM transactions t WHERE t.debt_payment_id = p.id ORDER BY t.deleted_at IS NULL DESC, t.id LIMIT 1) AS transaction_id,
       (SELECT t.uid FROM transactions t WHERE t.debt_payment_id = p.id ORDER BY t.deleted_at IS NULL DESC, t.id LIMIT 1) AS transaction_uid
     FROM debt_payments p
     JOIN debts d ON d.id = p.debt_id
     ORDER BY p.id`
  );
  return rows.map(fromPaymentDb);
}

export async function importNativeCounterparties(counterparties: Omit<Counterparty, "id">[]): Promise<void> {
  const db = await database();
  await db.withTransactionAsync(async () => {
    await importNativeCounterpartiesInside(db, counterparties);
  });
}

export async function importNativeCounterpartiesInside(db: Db, counterparties: Omit<Counterparty, "id">[]): Promise<void> {
  const now = new Date().toISOString();
  {
    for (const counterparty of counterparties) {
      await db.runAsync(
        `INSERT INTO counterparties (uid, name, type, phone, email, other_emails, note, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(uid) DO UPDATE SET
           name = excluded.name,
           type = excluded.type,
           phone = excluded.phone,
           email = excluded.email,
           other_emails = excluded.other_emails,
           note = excluded.note,
           updated_at = excluded.updated_at,
           deleted_at = excluded.deleted_at`,
        [
          counterparty.uid,
          counterparty.name,
          counterparty.type,
          counterparty.phone,
          counterparty.email ?? "",
          (counterparty.otherEmails ?? []).join("\n"),
          counterparty.note,
          counterparty.createdAt || now,
          counterparty.updatedAt || now,
          counterparty.deletedAt
        ]
      );
    }
  }
}

export async function importNativeDebts(debts: Array<Omit<Debt, "id" | "counterpartyId"> & { counterpartyUid: string }>): Promise<void> {
  const db = await database();
  await db.withTransactionAsync(async () => {
    await importNativeDebtsInside(db, debts);
  });
}

export async function importNativeDebtsInside(db: Db, debts: Array<Omit<Debt, "id" | "counterpartyId"> & { counterpartyUid: string }>): Promise<void> {
  const now = new Date().toISOString();
  {
    for (const debt of debts) {
      const counterparty = await db.getFirstAsync<{ id: number }>("SELECT id FROM counterparties WHERE uid = ?", [debt.counterpartyUid]);
      if (!counterparty) continue;
      await db.runAsync(
        `INSERT INTO debts
           (uid, counterparty_id, direction, kind, principal, category, account, date, due_date, note, amount_uncertain, group_id, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(uid) DO UPDATE SET
           counterparty_id = excluded.counterparty_id,
           direction = excluded.direction,
           kind = excluded.kind,
           principal = excluded.principal,
           category = excluded.category,
           account = excluded.account,
           date = excluded.date,
           due_date = excluded.due_date,
           note = excluded.note,
           amount_uncertain = excluded.amount_uncertain,
           group_id = excluded.group_id,
           updated_at = excluded.updated_at,
           deleted_at = excluded.deleted_at`,
        [
          debt.uid,
          counterparty.id,
          debt.direction,
          debt.kind,
          debt.principal,
          debt.kind === "deferred" ? debt.category : null,
          debt.kind === "cash" ? debt.account || "Cash" : null,
          debt.date,
          debt.dueDate,
          debt.note,
          debt.amountUncertain ? 1 : 0,
          debt.groupId ?? "",
          debt.createdAt || now,
          debt.updatedAt || now,
          debt.deletedAt
        ]
      );
    }
  }
}

/**
 * Imports payments after their debts and the ledger rows. A payment's ledger row is
 * found by its uid (transactionUid) and linked to it.
 */
export async function importNativeDebtPayments(payments: Array<Omit<DebtPayment, "id" | "debtId" | "transactionId"> & { debtUid: string }>): Promise<void> {
  const db = await database();
  await db.withTransactionAsync(async () => {
    await importNativeDebtPaymentsInside(db, payments);
  });
}

export async function importNativeDebtPaymentsInside(db: Db, payments: Array<Omit<DebtPayment, "id" | "debtId" | "transactionId"> & { debtUid: string }>): Promise<void> {
  const now = new Date().toISOString();
  {
    for (const payment of payments) {
      const debt = await db.getFirstAsync<{ id: number }>("SELECT id FROM debts WHERE uid = ?", [payment.debtUid]);
      if (!debt) continue;
      const transaction = payment.transactionUid
        ? await db.getFirstAsync<{ id: number }>("SELECT id FROM transactions WHERE uid = ?", [payment.transactionUid])
        : null;
      await db.runAsync(
        `INSERT INTO debt_payments (uid, debt_id, amount, date, account, note, legacy, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(uid) DO UPDATE SET
           debt_id = excluded.debt_id,
           amount = excluded.amount,
           date = excluded.date,
           account = excluded.account,
           note = excluded.note,
           legacy = excluded.legacy,
           updated_at = excluded.updated_at,
           deleted_at = excluded.deleted_at`,
        [
          payment.uid,
          debt.id,
          Math.abs(payment.amount),
          payment.date,
          payment.account,
          payment.note,
          transaction ? 0 : 1,
          payment.createdAt || now,
          payment.updatedAt || now,
          payment.deletedAt
        ]
      );
      const saved = await db.getFirstAsync<{ id: number }>("SELECT id FROM debt_payments WHERE uid = ?", [payment.uid]);
      if (saved && transaction) {
        await db.runAsync("UPDATE transactions SET debt_payment_id = ?, debt_id = NULL WHERE id = ?", [saved.id, transaction.id]);
      }
    }
  }
}

export async function clearDebtData(): Promise<void> {
  const db = await database();
  await db.withTransactionAsync(async () => {
    await db.runAsync("DELETE FROM debt_payments");
    await db.runAsync("DELETE FROM debts");
    await db.runAsync("DELETE FROM counterparties");
  });
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function validateDebtDraft(draft: DebtDraft) {
  const amount = Math.abs(draft.amount);
  // "Not sure of the amount" may be left at 0 (not known yet).
  if (!Number.isFinite(amount) || (amount <= 0 && !draft.amountUncertain)) throw new Error(t("Debt amount must be more than zero."));
  if (draft.kind === "deferred" && !draft.category.trim()) throw new Error(t("Choose a category: it is what each payment counts as."));
  if (!draft.counterpartyId && !draft.newCounterpartyName.trim()) throw new Error(t("Choose who this debt is with."));
}

async function createCounterpartyInside(db: Db, name: string, type: CounterpartyType, now: string) {
  const cleanName = name.trim();
  if (!cleanName) throw new Error(t("Choose who this debt is with."));
  // A typed name reuses that person; with two people of that name the user must pick one.
  const existing = await db.getAllAsync<{ id: number }>(
    "SELECT id FROM counterparties WHERE lower(name) = lower(?) AND deleted_at IS NULL ORDER BY id",
    [cleanName]
  );
  if (existing.length > 1) throw new Error(t("Several people are called {{name}}: pick one from the list.", { name: cleanName }));
  if (existing.length === 1) return existing[0].id;
  const result = await db.runAsync(
    `INSERT INTO counterparties (uid, name, type, phone, note, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, '', '', ?, ?, NULL)`,
    [makeUid("party"), cleanName, type, now, now]
  );
  return Number(result.lastInsertRowId);
}

function fromCounterpartyDb(row: DbCounterparty): Counterparty {
  return {
    id: row.id,
    uid: row.uid,
    name: row.name,
    type: row.type,
    phone: row.phone,
    email: row.email ?? "",
    otherEmails: (row.other_emails ?? "").split("\n").map((item) => item.trim()).filter(Boolean),
    contactId: row.contact_id ?? null,
    avatarUri: row.avatar_uri ?? null,
    contactSyncedAt: row.contact_synced_at ?? null,
    lastRemindedAt: row.last_reminded_at ?? null,
    note: row.note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at
  };
}

function fromDebtDb(row: DbDebt): Debt {
  return {
    id: row.id,
    uid: row.uid,
    counterpartyId: row.counterparty_id,
    counterpartyUid: row.counterparty_uid,
    direction: row.direction,
    kind: row.kind,
    principal: row.principal,
    category: row.category,
    account: row.account,
    date: row.date,
    dueDate: row.due_date,
    note: row.note,
    amountUncertain: row.amount_uncertain === 1,
    groupId: row.group_id ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at
  };
}

function fromDebtSummaryDb(row: DbDebtSummary): DebtSummary {
  const paidAmount = row.paid_amount ?? 0;
  const remainingAmount = Math.max(0, row.principal - paidAmount);
  return {
    ...fromDebtDb(row),
    counterpartyName: row.counterparty_name,
    counterpartyType: row.counterparty_type,
    paidAmount,
    remainingAmount,
    // An unknown amount (0, not sure) is still open, not "settled".
    status: row.amount_uncertain === 1 && row.principal <= EPSILON && paidAmount <= EPSILON ? "open" : debtStatus(row.principal, paidAmount),
    paymentCount: row.payment_count ?? 0,
    legacyPaymentCount: row.legacy_payment_count ?? 0
  };
}

export function debtStatus(principal: number, paidAmount: number): DebtStatus {
  if (principal - paidAmount <= EPSILON) return "settled";
  return paidAmount > EPSILON ? "partial" : "open";
}

function fromPaymentDb(row: DbPayment): DebtPayment {
  return {
    id: row.id,
    uid: row.uid,
    debtId: row.debt_id,
    debtUid: row.debt_uid,
    amount: row.amount,
    date: row.date,
    note: row.note,
    account: row.account,
    legacy: row.legacy === 1,
    transactionId: row.transaction_id,
    transactionUid: row.transaction_uid,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at
  };
}

function makeUid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
