// Note suggestions from the database: first letters and unmarked text find notes, text matches first,
// deleted rows are left out. The notes here are made up.
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const db = require(path.join(BUILD, "data/db.js"));
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}
const tx = (note) => ({
  externalId: null, note, amount: -30000, category: "Eating out", reportGroup: "expense", debtId: null,
  account: "Cash", currency: "VND", date: "01/12/2026", event: "", excludeReport: false, important: false
});
const debtDraft = (note) => ({
  counterpartyId: null, newCounterpartyName: "Lan", newCounterpartyType: "person", direction: "i_owe_them", kind: "deferred",
  amount: 100000, category: "Debt - payment", account: "Cash", date: "01/12/2026", dueDate: "", note
});

(async () => {
  h.freshDb();
  await db.initDb();

  await test("transactions: bbxx, unmarked text, text matches first, deleted left out", async () => {
    for (const note of ["bánh bao xá xíu", "cơm bbq", "Bún bò", "bánh bao xá xíu", "bò bía cũ"]) await db.upsertTransaction(tx(note));
    h.raw().prepare("UPDATE transactions SET deleted_at = 'x' WHERE note = 'bò bía cũ'").run();
    assert.deepEqual(await db.listNoteSuggestions("bbxx"), ["bánh bao xá xíu"]);
    assert.deepEqual(await db.listNoteSuggestions("banh"), ["bánh bao xá xíu"]);
    // "bánh bao xá xíu" was entered again after "Bún bò", so it is the more recent one.
    assert.deepEqual(await db.listNoteSuggestions("bb"), ["cơm bbq", "bánh bao xá xíu", "Bún bò"]);
    assert.deepEqual(await db.listNoteSuggestions("b b"), []);
  });

  await test("debts and payments: the same matching", async () => {
    await db.createDebt(debtDraft("tiền điện tháng 11"));
    await db.createDebt(debtDraft("tiền điện tháng 12"));
    // Created in the same millisecond, so their order is not checked here.
    assert.deepEqual((await db.listDebtPaymentNoteSuggestions("tdt")).sort(), ["tiền điện tháng 11", "tiền điện tháng 12"]);
    assert.deepEqual((await db.listDebtPaymentNoteSuggestions("DIEN")).sort(), ["tiền điện tháng 11", "tiền điện tháng 12"]);
  });
})();
