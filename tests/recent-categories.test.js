// "Recent" categories in the category pickers: newest use first (when the row was added or changed,
// not its date), per side, at most five, none for a short list. Categories and notes are made up.
const { test: nodeTest } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
const h = require("./support/harness");
const r = require(path.join(BUILD, "domain/recentCategories.js"));
const db = require(path.join(BUILD, "data/db.js"));
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}

const ALL = ["Eating out", "Groceries", "Fuel", "Rent", "Gifts", "Salary", "Bonus", "Coffee", "Debt", "Transfer", "Debt - payment"];
const use = (category, side, usedAt) => ({ category, side, usedAt });

test("newest use first, on the editor's side, at most five", () => {
  const uses = [
    use("Groceries", "expense", "2026-12-01T08:00:00.000Z"),
    use("Coffee", "expense", "2026-12-05T08:00:00.000Z"),
    use("Salary", "income", "2026-12-06T08:00:00.000Z"),
    use("Fuel", "expense", "2026-12-03T08:00:00.000Z"),
    use("Rent", "expense", "2026-11-20T08:00:00.000Z"),
    use("Eating out", "expense", "2026-12-04T08:00:00.000Z"),
    use("Gifts", "expense", "2026-11-01T08:00:00.000Z")
  ];
  assert.deepEqual(r.recentCategoryChoices(uses, ALL, "expense"), ["Coffee", "Eating out", "Fuel", "Groceries", "Rent"]);
  assert.deepEqual(r.recentCategoryChoices(uses, ALL, "income"), ["Salary"]);
  // No side (bulk move): both sides, once each.
  assert.deepEqual(r.recentCategoryChoices([...uses, use("Coffee", "income", "2026-12-07T08:00:00.000Z")], ALL).slice(0, 3), ["Coffee", "Salary", "Eating out"]);
});

test("only categories the picker offers; app-booked ones left out", () => {
  const uses = [
    use("Debt - payment", "expense", "2026-12-09T08:00:00.000Z"),
    use("Debt", "expense", "2026-12-08T08:00:00.000Z"),
    use("Transfer", "expense", "2026-12-07T08:00:00.000Z"),
    use("Old one", "expense", "2026-12-06T08:00:00.000Z"),
    use("Fuel", "expense", "2026-12-05T08:00:00.000Z")
  ];
  assert.deepEqual(r.recentCategoryChoices(uses, ALL, "expense"), ["Fuel"]);
});

test("no section without history or for a short list", () => {
  assert.deepEqual(r.recentCategoryChoices([], ALL, "expense"), []);
  const short = ["Eating out", "Groceries", "Fuel", "Rent", "Gifts", "Salary"];
  assert.deepEqual(r.recentCategoryChoices([use("Fuel", "expense", "2026-12-05T08:00:00.000Z")], short, "expense"), []);
});

const tx = (category, amount, extra = {}) => ({
  externalId: null, note: "made up", amount, category, reportGroup: amount < 0 ? "expense" : "income", debtId: null,
  account: "Cash", currency: "VND", date: "01/01/2020", event: "", excludeReport: false, important: false, ...extra
});

(async () => {
  h.freshDb();
  await db.initDb();

  await test("from the database: by added/changed time, not the row's date; deleted rows and transfers left out", async () => {
    for (const [category, amount, date] of [["Groceries", -50000, "01/12/2026"], ["Fuel", -80000, "01/01/2020"], ["Salary", 9000000, "01/12/2026"], ["Coffee", -30000, "05/12/2026"]]) {
      await db.upsertTransaction(tx(category, amount, { date }));
    }
    const raw = h.raw();
    raw.prepare("UPDATE transactions SET updated_at = '2026-12-01T00:00:00.000Z' WHERE category = 'Groceries'").run();
    raw.prepare("UPDATE transactions SET updated_at = '2026-12-03T00:00:00.000Z' WHERE category = 'Fuel'").run();
    raw.prepare("UPDATE transactions SET updated_at = '2026-12-02T00:00:00.000Z' WHERE category = 'Salary'").run();
    raw.prepare("UPDATE transactions SET updated_at = '2026-12-04T00:00:00.000Z', deleted_at = 'x' WHERE category = 'Coffee'").run();
    await db.upsertTransaction(tx("Rent", -100000));
    raw.prepare("UPDATE transactions SET updated_at = '2026-12-05T00:00:00.000Z', transfer_id = 'made-up' WHERE category = 'Rent'").run();
    const uses = await db.listRecentCategoryUses();
    assert.deepEqual(uses.map((u) => [u.category, u.side]), [["Fuel", "expense"], ["Salary", "income"], ["Groceries", "expense"]]);
    assert.deepEqual(r.recentCategoryChoices(uses, ALL, "expense"), ["Fuel", "Groceries"]);
  });
})();
