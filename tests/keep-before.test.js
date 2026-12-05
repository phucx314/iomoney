// "Keep everything as before" must give the totals the old app showed:
// expense = expense rows + old debt_payment rows (marked as transactions); loan_out / borrowed /
// repayments received not counted. Fixture shaped like the user's data after migration v2.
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
let seq = 0;
const row = (note, amount, category, group, date, extra = {}) => {
  seq += 1;
  h.raw()
    .prepare(
      `INSERT INTO transactions (uid, note, amount, category, report_group, account, currency, date, event, exclude_report, important, created_at, updated_at, debt_payment_id)
       VALUES (?, ?, ?, ?, ?, 'Cash', 'VND', ?, '', 0, 0, ?, ?, ?)`
    )
    .run(`fx-${seq}`, note, amount, category, group, date, now, now, extra.debtPaymentId ?? null);
};
/** An old cash debt as migration v2 leaves it: opening row, payments (in ledger or legacy), a review card. */
async function oldDebt(name, direction, principal, payments) {
  const debtId = await db.createDebt({
    counterpartyId: null, newCounterpartyName: name, newCounterpartyType: "person", direction, kind: "cash",
    amount: principal, category: "", account: "Cash", date: "01/09/2026", dueDate: "", note: name
  });
  for (const [amount, inLedger] of payments) {
    seq += 1;
    h.raw().prepare("INSERT INTO debt_payments (uid, debt_id, amount, date, account, note, legacy, created_at, updated_at) VALUES (?, ?, ?, '10/09/2026', 'Cash', '', ?, ?, ?)")
      .run(`p-${seq}`, debtId, amount, inLedger ? 0 : 1, now, now);
    const paymentId = one("SELECT max(id) AS id FROM debt_payments").id;
    // The old "debt_payment" row: migration made it report_group "debt", amount signed, category kept.
    if (inLedger) row(`Repay ${name}`, direction === "i_owe_them" ? -amount : amount, "Debt - payment", "debt", "10/09/2026", { debtPaymentId: paymentId });
  }
  h.raw().prepare("INSERT INTO legacy_review_items (kind, payload, created_at) VALUES ('legacy_debt', ?, ?)").run(JSON.stringify({ debtId }), now);
  return { debtId, itemId: one("SELECT max(id) AS id FROM legacy_review_items").id };
}
const totals = async () => {
  const s = await db.getPeriodSummary({ mode: "month", month: "all" });
  return { income: s.totalInflow, expense: s.expense };
};
const lastUndo = async () => (await db.listUndoItems())[0];

(async () => {
  h.freshDb();
  await db.initDb();
  row("Salary", 1000000, "Salary", "income", "05/09/2026");
  row("Groceries", -300000, "Food", "expense", "06/09/2026");
  const rent = await oldDebt("Roommate", "i_owe_them", 8800000, [[8800000, true]]); // repayment WAS the expense
  const lunch = await oldDebt("Colleague", "i_owe_them", 50000, [[50000, false]]); // unmarked: user recorded the expense
  row("Lunch", -50000, "Food", "expense", "09/09/2026");
  const lent = await oldDebt("Friend", "they_owe_me", 200000, [[100000, false]]);
  const mixed = await oldDebt("Mixed", "i_owe_them", 43834, [[20000, true], [23834, false]]);
  const mom = await oldDebt("Mom", "i_owe_them", 9000000, [[5000000, true], [5000000, true]]); // paid back more than the principal
  const all = [rent, lunch, lent, mixed, mom];
  const OLD = { income: 1000000, expense: 300000 + 50000 + 8800000 + 20000 + 10000000 };
  const ledgerRows = () => q("SELECT id, amount, deleted_at FROM transactions WHERE debt_payment_id IS NOT NULL ORDER BY id");

  await test("card data says which cards count repayments as spending", async () => {
    const state = await db.getLegacyReviewState();
    const by = (d) => state.legacyDebts.find((r) => r.debt.id === d.debtId);
    assert.deepEqual([rent, lunch, lent, mixed, mom].map((d) => by(d).keepAsBefore), ["deferred", "cash", "cash", "deferred", "deferred"]);
    assert.equal(by(mom).ledgerPaymentTotal, 10000000);
    assert.equal(by(mixed).ledgerPaymentCount, 1);
  });

  await test("2.2.1 keep-all (all cash) loses the marked repayments; its Undo restores every card", async () => {
    // What the old button did: every card "money moved", nothing added.
    await db.resolveLegacyDebts(all.map((d) => d.itemId), "cash", { addLegacyPayments: false, undoLabel: "Kept 5 old debts as before" });
    assert.deepEqual(await totals(), { income: 1000000, expense: 350000 }, "the bug: 18.82M of expense gone");
    const undo = await lastUndo();
    assert.equal(undo.label, "Kept 5 old debts as before");
    await db.undoItem(undo.id);
    assert.equal((await db.getLegacyReviewState()).legacyDebts.length, 5, "all five cards open again");
  });

  await test("new keep-all: income and expense equal the old app's totals", async () => {
    const legacyBefore = q("SELECT id, legacy FROM debt_payments ORDER BY id");
    const lunchRow = one("SELECT * FROM transactions WHERE note = 'Lunch'");
    assert.equal(await db.keepLegacyDebtsAsBefore(all.map((d) => d.itemId)), 5);
    assert.deepEqual(await totals(), OLD);
    assert.equal((await db.getLegacyReviewState()).legacyDebts.length, 0, "every card answered");
    assert.deepEqual(q("SELECT id, legacy FROM debt_payments ORDER BY id"), legacyBefore, "unmarked payments stay out");
    assert.deepEqual(one("SELECT * FROM transactions WHERE note = 'Lunch'"), lunchRow, "self-recorded expense untouched");
    const kind = (d) => one("SELECT kind FROM debts WHERE id = ?", d.debtId).kind;
    assert.deepEqual(all.map(kind), ["deferred", "cash", "cash", "deferred", "deferred"]);
    const momRows = q("SELECT t.amount, t.report_group, t.category FROM transactions t JOIN debt_payments p ON p.id = t.debt_payment_id WHERE p.debt_id = ? AND t.deleted_at IS NULL", mom.debtId);
    assert.deepEqual(momRows, [
      { amount: -5000000, report_group: "expense", category: "Debt - payment" },
      { amount: -5000000, report_group: "expense", category: "Debt - payment" }
    ]);
    assert.equal(q("SELECT * FROM transactions WHERE debt_id = ? AND deleted_at IS NULL", mom.debtId).length, 0, "opening row to Trash");
    assert.equal(q("SELECT * FROM transactions WHERE debt_id = ? AND deleted_at IS NULL", lent.debtId).length, 1, "cash card keeps its opening row");
  });

  await test("undo of the new keep-all, then the mom card alone as money moved", async () => {
    const rowsBefore = ledgerRows();
    await db.undoItem((await lastUndo()).id);
    assert.deepEqual(await totals(), { income: 1000000, expense: 350000 }, "back to where it was");
    assert.equal((await db.getLegacyReviewState()).legacyDebts.length, 5);
    assert.ok(q("SELECT kind FROM debts").every((d) => d.kind === "cash"));
    assert.equal(ledgerRows().length, rowsBefore.length);
    // The user wants only mom's repayments not counted as spending: answer that card on its own.
    await db.resolveLegacyDebt(mom.itemId, "cash");
    await db.keepLegacyDebtsAsBefore((await db.getLegacyReviewState()).legacyDebts.map((r) => r.itemId));
    assert.deepEqual(await totals(), { income: 1000000, expense: OLD.expense - 10000000 });
  });
})();
