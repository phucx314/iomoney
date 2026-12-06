// A bank notification with a waiting pay code records the debt payment once. Data here is made up.
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const db = require(path.join(BUILD, "data/db.js"));
const pc = require(path.join(BUILD, "data/payCodeRepository.js"));
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}
const debtDraft = (amount) => ({
  counterpartyId: null, newCounterpartyName: "Minh", newCounterpartyType: "person", direction: "i_owe_them", kind: "deferred",
  amount, category: "Debt - payment", account: "Cash", date: "01/12/2026", dueDate: "", note: ""
});
const payments = () => h.raw().prepare("SELECT amount, note FROM debt_payments WHERE deleted_at IS NULL").all();

(async () => {
  h.freshDb();
  await db.initDb();
  const debtId = await db.createDebt(debtDraft(800000));
  const debt = await db.getDebtSummary(debtId);

  await test("one notification records one payment; the same one again does nothing", async () => {
    await pc.savePayCode({ code: "IOM7K2Q", debtId, counterpartyId: debt.counterpartyId, amount: 500000, note: "Linh tra no", account: "Cash" });
    assert.deepEqual((await pc.listPendingPayCodes()).map((item) => item.code), ["IOM7K2Q"]);
    const text = "TK 0011xxx678 -500,000VND. SD: 1,000,000VND. ND: LINH TRA NO IOM7K2Q";
    const first = await pc.applyPayCodeMatch(text);
    assert.equal(first.kind, "recorded");
    assert.deepEqual([first.amount, first.expected], [500000, 500000]);
    assert.deepEqual(payments(), [{ amount: 500000, note: "Linh tra no" }]);
    assert.equal(await pc.isPayCodeUsed("iom7k2q"), true);
    assert.equal(await pc.applyPayCodeMatch(text), null);
    assert.equal(payments().length, 1);
    assert.deepEqual(await pc.listPendingPayCodes(), []);
    // Undo works like any payment.
    await db.deleteDebtPayments([first.paymentId]);
    assert.equal(payments().length, 0);
  });

  await test("another amount in the notification is recorded and flagged", async () => {
    await pc.savePayCode({ code: "IOMABCD", debtId, counterpartyId: debt.counterpartyId, amount: 500000, note: "", account: "Cash" });
    const match = await pc.applyPayCodeMatch("GD: -300,000 VND ND iomabcd");
    assert.deepEqual([match.kind, match.amount, match.expected], ["recorded", 300000, 500000]);
  });

  await test("an expired or unknown code does nothing; more than what is left is left to the user", async () => {
    const old = new Date(Date.now() - 49 * 60 * 60 * 1000);
    await pc.savePayCode({ code: "IOMOLD2", debtId, counterpartyId: debt.counterpartyId, amount: 100000, note: "", account: "Cash" }, old);
    assert.equal(await pc.applyPayCodeMatch("-100,000VND IOMOLD2"), null);
    assert.equal(await pc.applyPayCodeMatch("-100,000VND IOMZZZZ"), null);
    const before = payments().length;
    await pc.savePayCode({ code: "IOMBIG9", debtId, counterpartyId: debt.counterpartyId, amount: 900000, note: "", account: "Cash" });
    const big = await pc.applyPayCodeMatch("-900,000VND IOMBIG9");
    assert.equal(big.kind, "overpaid");
    assert.equal(payments().length, before);
  });
})();
