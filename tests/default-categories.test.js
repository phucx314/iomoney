const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const B = BUILD;
const db = require(path.join(B, "data/db.js"));
const cat = require(path.join(B, "domain/category.js"));
const i18n = require(path.join(B, "i18n/index.js"));
const vi = require(path.join(B, "i18n/vi.js")).vi;
const parser = require(path.join(B, "application/smartParser.js"));
const glyphs = require(path.join(B, "shared/icons/glyphs.js"));
const q = (s, ...p) => h.raw().prepare(s).all(...p);
const one = (s, ...p) => h.raw().prepare(s).get(...p);
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}
const meta = () => new Map(q("SELECT name, icon, default_report_group FROM category_meta").map((r) => [r.name, r]));
const now = new Date().toISOString();

(async () => {
  await test("every default has an icon that exists, a report group and a Vietnamese name", async () => {
    const names = cat.DEFAULT_CATEGORIES.map((c) => c.name);
    assert.equal(new Set(names).size, names.length, "no duplicate names");
    for (const item of cat.DEFAULT_CATEGORIES) {
      assert.ok(glyphs.isIconName(item.icon), `icon ${item.icon}`);
      assert.ok(["expense", "income", "gift", "refund"].includes(item.group), item.name);
      assert.ok(item.name in vi, `vi text for ${item.name}`);
      assert.ok(cat.isBuiltInCategory(item.name));
    }
    assert.equal(cat.categoryLabel("Groceries", "vi"), "Đi chợ");
    assert.equal(cat.categoryLabel("Electricity", "vi"), "Tiền điện");
  });

  await test("new user: all defaults with their icon and report group", async () => {
    h.freshDb();
    await db.initDb();
    const m = meta();
    for (const item of cat.DEFAULT_CATEGORIES) {
      assert.ok(m.has(item.name), `missing ${item.name}`);
      assert.equal(m.get(item.name).icon, item.icon);
      assert.equal(m.get(item.name).default_report_group, item.group);
    }
    assert.equal(m.get("Gift received").default_report_group, "gift");
    assert.equal(m.get("Refund").default_report_group, "refund");
    assert.ok((await db.listCategories()).includes("Coffee & drinks"));
  });

  await test("existing user: only missing ones are added; theirs are never renamed or overwritten", async () => {
    h.freshDb();
    await db.initDb();
    // Make it look like a user from before this version.
    h.raw().exec("DELETE FROM category_meta; DELETE FROM settings WHERE key = 'default_categories_version';");
    h.raw().prepare("INSERT INTO category_meta (name, icon, default_report_group, created_at, updated_at) VALUES ('Rent', 'home', 'expense', ?, ?)").run(now, now);
    h.raw().prepare("INSERT INTO category_meta (name, icon, default_report_group, created_at, updated_at) VALUES ('Tiền điện', 'flash', 'expense', ?, ?)").run(now, now);
    h.raw()
      .prepare(
        "INSERT INTO transactions (uid, note, amount, category, report_group, account, currency, date, event, exclude_report, important, created_at, updated_at) VALUES ('u1', 'veg', -50000, 'groceries', 'expense', 'Cash', 'VND', '01/11/2026', '', 0, 0, ?, ?)"
      )
      .run(now, now);
    await db.initDb();
    const m = meta();
    assert.equal(m.get("Rent").icon, "home", "the user's icon is kept");
    assert.ok(!m.has("Groceries"), "they already use 'groceries'");
    assert.ok(!m.has("Electricity"), "they already have 'Tiền điện' (its Vietnamese name)");
    assert.ok(m.has("Tiền điện") && m.has("Fuel") && m.has("Salary & Allowance"));
    assert.equal(one("SELECT category FROM transactions WHERE uid = 'u1'").category, "groceries", "rows untouched");
    assert.equal(m.size, cat.DEFAULT_CATEGORIES.length - 2 + 1);
  });

  await test("runs once: a default the user removed does not come back", async () => {
    h.raw().exec("DELETE FROM category_meta WHERE name = 'Fuel'");
    await db.initDb();
    assert.ok(!meta().has("Fuel"));
  });

  await test("Smart Notes picks the new categories, but keeps a broad one the user already uses", async () => {
    const categories = [...new Set([...cat.DEFAULT_CATEGORIES.map((c) => c.name)])];
    const parse = async (text, list = categories) => (await parser.parseSmartNote(text, parser.DEFAULT_SMART_PARSER_SETTINGS, { categories: list, accounts: ["Cash"] }))[0].category;
    assert.equal(await parse("xăng 50k"), "Fuel");
    assert.equal(await parse("grab về nhà 45k"), "Ride-hailing & taxi");
    assert.equal(await parse("tiền điện tháng 11 500k"), "Electricity");
    assert.equal(await parse("nạp tiền điện thoại 100k"), "Phone top-up");
    assert.equal(await parse("trà sữa 35k"), "Coffee & drinks");
    assert.equal(await parse("đi chợ 200k"), "Groceries");
    assert.equal(await parse("phở 50k"), "Eating out");
    assert.equal(await parse("bảo hiểm xe 300k"), "Insurance");
    assert.equal(await parse("gửi xe 5k"), "Parking");
    assert.equal(await parse("netflix 260k"), "Subscriptions");
    assert.equal(await parse("bán lại đồ cũ 500k"), "Selling items");
    assert.equal(await parse("lương tháng 15tr"), "Salary & Allowance");
    assert.equal(await parse("tiền điện 500k", [...categories, "Utilities"]), "Utilities", "habit kept");
    assert.equal(await parse("phở 50k", [...categories, "Food & Beverage"]), "Food & Beverage");
  });

  await test("pickers sort by the shown name in the app's language", async () => {
    await i18n.setLanguage("vi");
    const sorted = cat.sortCategoriesByLabel(["Water", "Groceries", "Books"]);
    assert.deepEqual(sorted.map((n) => cat.categoryLabel(n)), ["Đi chợ", "Sách", "Tiền nước"]);
    await i18n.setLanguage("en");
    assert.deepEqual(cat.sortCategoriesByLabel(["Water", "Groceries", "Books"]), ["Books", "Groceries", "Water"]);
  });
})();
