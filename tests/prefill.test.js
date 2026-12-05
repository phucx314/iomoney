const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const B = BUILD;
const db = require(path.join(B, "data/db.js"));
const cat = require(path.join(B, "domain/category.js"));
const q = (s, ...p) => h.raw().prepare(s).all(...p);
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}

(async () => {
  h.freshDb();
  await db.initDb();

  await test("debt category follows direction and kind, as the app books them", async () => {
    assert.equal(cat.debtAutoCategory("i_owe_them", "deferred"), "Debt - payment");
    assert.equal(cat.debtAutoCategory("they_owe_me", "deferred"), "Debt - repayment");
    assert.equal(cat.debtAutoCategory("they_owe_me", "cash"), "Debt - lent");
    assert.equal(cat.debtAutoCategory("i_owe_them", "cash"), "Debt - borrowed");
    assert.ok(cat.isDebtAutoCategory("Debt - payment") && !cat.isDebtAutoCategory("Eating out"));
  });

  await test("a pay-later debt with the automatic category saves, and its payment is an expense in it", async () => {
    const id = await db.createDebt({
      counterpartyId: null, newCounterpartyName: "Tiến", newCounterpartyType: "person", direction: "i_owe_them", kind: "deferred",
      amount: 45000, category: cat.debtAutoCategory("i_owe_them", "deferred"), account: "Cash", date: "01/12/2026", dueDate: "", note: "bún cá"
    });
    await db.recordDebtPayment({ debtId: id, amount: 45000, date: "02/12/2026", note: "", account: "Cash" });
    const row = q("SELECT amount, report_group, category FROM transactions WHERE deleted_at IS NULL AND debt_payment_id IS NOT NULL")[0];
    assert.deepEqual(row, { amount: -45000, report_group: "expense", category: "Debt - payment" });
  });

  await test("a new transaction starts with no preset category", async () => {
    assert.equal(db.makeBlankTransaction("01/12/2026").category, "");
  });
})();
