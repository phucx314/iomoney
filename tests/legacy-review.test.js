const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const B = BUILD;
const db = require(path.join(B, "data/db.js"));
const q = (s, ...p) => h.raw().prepare(s).all(...p);
const one = (s, ...p) => h.raw().prepare(s).get(...p);
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}

const now = new Date().toISOString();
/** An old cash debt as the migration leaves it: opening row, legacy payments, an open review card. */
async function oldDebt(name, direction, principal, payments) {
  const debtId = await db.createDebt({
    counterpartyId: null, newCounterpartyName: name, newCounterpartyType: "person", direction, kind: "cash",
    amount: principal, category: "", account: "Cash", date: "01/10/2026", dueDate: "", note: "bún cá rô"
  });
  const paymentIds = payments.map(([amount, date, account], index) => {
    h.raw().prepare("INSERT INTO debt_payments (uid, debt_id, amount, date, account, note, legacy, created_at, updated_at) VALUES (?, ?, ?, ?, ?, '', 1, ?, ?)")
      .run(`old-${name}-${index}`, debtId, amount, date, account, now, now);
    return one("SELECT id FROM debt_payments WHERE uid = ?", `old-${name}-${index}`).id;
  });
  h.raw().prepare("INSERT INTO legacy_review_items (kind, payload, created_at) VALUES ('legacy_debt', ?, ?)").run(JSON.stringify({ debtId }), now);
  const itemId = one("SELECT max(id) AS id FROM legacy_review_items").id;
  return { debtId, paymentIds, itemId };
}
const live = (sql, ...p) => q(`SELECT * FROM transactions WHERE deleted_at IS NULL AND ${sql}`, ...p);
const lastUndo = async () => (await db.listUndoItems())[0];

(async () => {
  h.freshDb();
  await db.initDb();
  // The user's case: a friend paid for food, the user paid the friend back later.
  const tien = await oldDebt("Tiến", "i_owe_them", 45000, [[20000, "05/10/2026", "Cash"], [25000, "07/10/2026", "Bank"]]);
  const lan = await oldDebt("Lan", "they_owe_me", 100000, [[40000, "03/10/2026", "Cash"]]);

  await test("review card shows status, remaining and the legacy payments; still owed sorts first", async () => {
    const state = await db.getLegacyReviewState();
    const [first, second] = state.legacyDebts;
    assert.equal(first.debt.id, lan.debtId, "still owed first");
    assert.equal(first.fullyPaid, false);
    assert.equal(first.remaining, 60000);
    assert.equal(second.debt.id, tien.debtId);
    assert.equal(second.fullyPaid, true);
    assert.equal(second.remaining, 0);
    assert.deepEqual(second.legacyPayments.map((p) => [p.amount, p.date, p.account]), [[20000, "05/10/2026", "Cash"], [25000, "07/10/2026", "Bank"]]);
    assert.equal(second.ledgerPaymentCount, 0);
  });

  await test("pay later: ticked old payment becomes an expense, unticked stays out; undo puts all back", async () => {
    await db.resolveLegacyDebt(tien.itemId, "deferred", { category: "Food", addPaymentIds: [tien.paymentIds[0]] });
    assert.equal(live("debt_id = ?", tien.debtId).length, 0, "opening row to Trash");
    const added = live("debt_payment_id = ?", tien.paymentIds[0]);
    assert.equal(added.length, 1);
    assert.deepEqual([added[0].amount, added[0].report_group, added[0].category, added[0].date, added[0].account], [-20000, "expense", "Food", "05/10/2026", "Cash"]);
    assert.equal(live("debt_payment_id = ?", tien.paymentIds[1]).length, 0, "unticked: no row");
    assert.equal(one("SELECT legacy FROM debt_payments WHERE id = ?", tien.paymentIds[1]).legacy, 1);
    assert.equal(one("SELECT kind FROM debts WHERE id = ?", tien.debtId).kind, "deferred");
    assert.ok(!(await db.getLegacyReviewState()).legacyDebts.some((r) => r.itemId === tien.itemId), "card answered");

    await db.undoItem((await lastUndo()).id);
    assert.equal(one("SELECT kind FROM debts WHERE id = ?", tien.debtId).kind, "cash");
    assert.equal(live("debt_id = ?", tien.debtId).length, 1, "opening row back");
    assert.equal(live("debt_payment_id = ?", tien.paymentIds[0]).length, 0, "added row gone");
    assert.equal(one("SELECT legacy FROM debt_payments WHERE id = ?", tien.paymentIds[0]).legacy, 1);
    assert.ok((await db.getLegacyReviewState()).legacyDebts.some((r) => r.itemId === tien.itemId), "card open again");
  });

  await test("pay later with both ticked: the whole 45.000 shows as expense", async () => {
    await db.resolveLegacyDebt(tien.itemId, "deferred", { category: "Food", addPaymentIds: tien.paymentIds });
    const rows = live("debt_payment_id IN (?, ?)", ...tien.paymentIds);
    assert.equal(rows.reduce((sum, row) => sum + row.amount, 0), -45000);
    assert.ok(rows.every((row) => row.report_group === "expense"));
    await db.undoItem((await lastUndo()).id);
  });

  await test("money moved (cash): ticked old payment is added as a debt repayment, not income", async () => {
    await db.resolveLegacyDebt(lan.itemId, "cash", { addPaymentIds: [lan.paymentIds[0], tien.paymentIds[0]] });
    const row = live("debt_payment_id = ?", lan.paymentIds[0]);
    assert.equal(row.length, 1);
    assert.deepEqual([row[0].amount, row[0].report_group, row[0].date], [40000, "debt", "03/10/2026"]);
    assert.equal(live("debt_payment_id = ?", tien.paymentIds[0]).length, 0, "another debt's payment is ignored");
    assert.equal(live("debt_id = ?", lan.debtId).length, 1, "opening row stays");
    await db.undoItem((await lastUndo()).id);
    assert.equal(live("debt_payment_id = ?", lan.paymentIds[0]).length, 0);
    assert.ok((await db.getLegacyReviewState()).legacyDebts.some((r) => r.itemId === lan.itemId));
  });

  await test("batch: one answer for every fully paid card, one undo entry for all", async () => {
    const a = await oldDebt("An", "i_owe_them", 30000, [[30000, "10/10/2026", "Cash"]]);
    const b = await oldDebt("Bình", "i_owe_them", 15000, [[5000, "11/10/2026", "Cash"], [10000, "12/10/2026", "Cash"]]);
    const state = await db.getLegacyReviewState();
    const paid = state.legacyDebts.filter((r) => r.fullyPaid);
    assert.deepEqual(paid.map((r) => r.debt.id).sort(), [tien.debtId, a.debtId, b.debtId].sort());
    const total = paid.reduce((sum, r) => sum + r.debt.principal, 0);
    assert.equal(total, 90000);
    const count = await db.resolveLegacyDebts(paid.map((r) => r.itemId), "deferred", { category: "Food", addLegacyPayments: true });
    assert.equal(count, 3);
    const after = await db.getLegacyReviewState();
    assert.deepEqual(after.legacyDebts.map((r) => r.debt.id), [lan.debtId], "only the still-owed card left");
    const expense = q("SELECT sum(amount) AS s FROM transactions WHERE deleted_at IS NULL AND report_group = 'expense'")[0].s;
    assert.equal(expense, -90000);
    const undo = await lastUndo();
    assert.equal(undo.label, "Answered 3 old debts");
    assert.equal(undo.targetType, "debt_batch");
    await db.undoItem(undo.id);
    assert.equal((await db.getLegacyReviewState()).legacyDebts.length, 4, "all cards open again");
    assert.equal(q("SELECT count(*) AS n FROM transactions WHERE deleted_at IS NULL AND report_group = 'expense'")[0].n, 0);
    assert.equal(q("SELECT count(*) AS n FROM debt_payments WHERE legacy = 1 AND deleted_at IS NULL")[0].n, 6);
    assert.equal(q("SELECT count(*) AS n FROM debts WHERE kind = 'cash'")[0].n, 4);
  });

  await test("batch is all or nothing: an already answered card stops it", async () => {
    const state = await db.getLegacyReviewState();
    await db.resolveLegacyDebt(state.legacyDebts[0].itemId, "cash");
    await assert.rejects(() => db.resolveLegacyDebts(state.legacyDebts.map((r) => r.itemId), "deferred", { category: "Food", addLegacyPayments: true }), /already answered/);
    assert.equal((await db.getLegacyReviewState()).legacyDebts.length, 3, "nothing else changed");
  });

  await test("keep everything as before: still owed and fully paid cards answered, ledger untouched, one undo", async () => {
    // a payment the old version had marked as a transaction keeps its row
    const marked = await oldDebt("Marked", "they_owe_me", 50000, []);
    await db.recordDebtPayment({ debtId: marked.debtId, amount: 20000, date: "15/10/2026", note: "", account: "Cash" });
    let state = await db.getLegacyReviewState();
    assert.ok(state.legacyDebts.some((r) => !r.fullyPaid) && state.legacyDebts.some((r) => r.fullyPaid), "both groups present");
    const snapshot = () => q("SELECT id, amount, report_group, category, account, date, deleted_at FROM transactions ORDER BY id");
    const before = snapshot();
    const legacyBefore = q("SELECT id, legacy FROM debt_payments ORDER BY id");
    const n = state.legacyDebts.length;
    assert.equal(await db.keepLegacyDebtsAsBefore(state.legacyDebts.map((r) => r.itemId)), n);
    assert.deepEqual(snapshot(), before, "no ledger row added, changed or trashed");
    assert.deepEqual(q("SELECT id, legacy FROM debt_payments ORDER BY id"), legacyBefore, "unmarked payments stay out of the ledger");
    assert.ok(q("SELECT kind FROM debts").every((d) => d.kind === "cash"));
    state = await db.getLegacyReviewState();
    assert.equal(state.legacyDebts.length, 0, "every card answered");
    assert.equal(q("SELECT count(*) AS n FROM legacy_review_items WHERE kind = 'legacy_debt' AND resolved_at IS NULL")[0].n, 0);
    const undo = await lastUndo();
    assert.equal(undo.label, `Kept ${n} old debts as before`);
    await db.undoItem(undo.id);
    assert.equal((await db.getLegacyReviewState()).legacyDebts.length, n, "questions back after undo");
    assert.deepEqual(snapshot().map((r) => [r.id, r.amount, r.deleted_at]), before.map((r) => [r.id, r.amount, r.deleted_at]), "undo changes no row either");
  });
})();
