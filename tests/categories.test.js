const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const B = BUILD;
const db = require(path.join(B, "data/db.js"));
const i18n = require(path.join(B, "i18n/index.js"));
const cat = require(path.join(B, "domain/category.js"));
const q = (s, ...p) => h.raw().prepare(s).all(...p);
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}
const now = new Date().toISOString();
let seq = 0;
const row = (note, category, amount = -10000) => {
  seq += 1;
  h.raw()
    .prepare(
      `INSERT INTO transactions (uid, note, amount, category, report_group, account, currency, date, event, exclude_report, important, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'expense', 'Cash', 'VND', '05/11/2026', '', 0, 0, ?, ?)`
    )
    .run(`c-${seq}`, note, amount, category, now, now);
};
const filter = (query) => ({ query, period: { mode: "month", month: "all" }, categories: [], flow: "all", scope: "all", sort: "dateDesc" });
const notes = async (query) => (await db.listTransactions(filter(query))).map((tx) => tx.note).sort();

(async () => {
  h.freshDb();
  await db.initDb();
  row("pho", "Food & Beverage");
  row("bun cha", "Ăn uống"); // a category the user typed, equal to the Vietnamese label
  row("grab", "Transportation");
  row("sach", "Sách cũ"); // the user's own category

  await test("label: built-in names translate, everything else is shown as stored", async () => {
    await i18n.setLanguage("en");
    assert.equal(cat.categoryLabel("Food & Beverage"), "Food & Beverage");
    assert.equal(cat.categoryLabel("Debt - payment"), "Debt - payment");
    await i18n.setLanguage("vi");
    assert.equal(cat.categoryLabel("Food & Beverage"), "Ăn uống");
    assert.equal(cat.categoryLabel("Debt - payment"), "Nợ - trả nợ");
    assert.equal(cat.categoryLabel("Other"), "Khác");
    assert.equal(cat.categoryLabel("Food & Beverage", "en"), "Food & Beverage", "explicit language wins");
    assert.equal(cat.categoryLabel("Sách cũ"), "Sách cũ");
    assert.equal(cat.categoryLabel("Coffee"), "Coffee", "an English word that is not built-in stays as typed");
    assert.equal(cat.categoryLabel(""), "");
    assert.ok(cat.isBuiltInCategory("Food & Beverage") && !cat.isBuiltInCategory("Ăn uống"));
    // every built-in name has a Vietnamese text
    const viText = require(path.join(B, "i18n/vi.js")).vi;
    for (const name of cat.BUILT_IN_CATEGORIES) assert.ok(name in viText, `no vi text for ${name}`);
  });

  await test("user category equal to a translation is never translated or merged", async () => {
    await i18n.setLanguage("vi");
    assert.equal(cat.categoryLabel("Ăn uống"), "Ăn uống");
    await i18n.setLanguage("en");
    assert.equal(cat.categoryLabel("Ăn uống"), "Ăn uống", "stays Vietnamese in English: it is the user's text");
    const categories = await db.listCategories();
    assert.ok(categories.includes("Food & Beverage") && categories.includes("Ăn uống"), "two separate categories");
    assert.deepEqual(q("SELECT DISTINCT category FROM transactions ORDER BY category").map((r) => r.category), ["Food & Beverage", "Sách cũ", "Transportation", "Ăn uống"].sort());
  });

  await test("search finds built-in categories by stored name and by translated label", async () => {
    await i18n.setLanguage("vi");
    assert.ok((await notes("ăn uống")).includes("pho"), "Vietnamese label finds Food & Beverage rows");
    assert.ok((await notes("Ăn uống")).includes("bun cha") && (await notes("Ăn uống")).includes("pho"), "and the user's own Ăn uống rows");
    assert.ok((await notes("an uong")).includes("pho"), "without accents too");
    assert.ok((await notes("food")).includes("pho"), "English name still works in Vietnamese");
    assert.ok((await notes("đi lại")).includes("grab"));
    await i18n.setLanguage("en");
    assert.ok((await notes("food")).includes("pho"));
    assert.ok(!(await notes("food")).includes("bun cha"));
    assert.deepEqual(await notes("sách"), ["sach"], "user category found by its own name");
  });

  await test("filters, CSV export and stored values keep the English name", async () => {
    await i18n.setLanguage("vi");
    const only = await db.listTransactions({ ...filter(""), categories: ["Food & Beverage"] });
    assert.deepEqual(only.map((tx) => tx.note), ["pho"]);
    assert.equal(only[0].category, "Food & Beverage");
    const { csv } = await require(path.join(B, "data/nativeBackup.js")).buildNativeCsv();
    assert.ok(csv.includes("Food & Beverage"));
    assert.ok(!/,Ăn uống,[^\n]*pho/.test(csv), "no row is exported with a translated name");
    await i18n.setLanguage("en");
  });
})();
