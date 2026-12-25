// A new row's category from the user's own history: notes they filed before, then the keyword
// rules, then the Settings default. Smart Notes (local, online) and the transaction form use it.
// Every note and category here is made up.
const { test } = require("node:test");
const assert = require("assert");
const path = require("path");
const { BUILD } = require("./support/paths");
const h = require("./support/harness");
const db = require(path.join(BUILD, "data/db.js"));
const history = require(path.join(BUILD, "data/categoryHistory.js"));
const g = require(path.join(BUILD, "domain/categoryGuess.js"));
const sp = require(path.join(BUILD, "application/smartParser.js"));
const { CategorySuggester, suggestedCategory } = require(path.join(BUILD, "application/categorySuggester.js"));

let day = 0;
/** One row; each new one is a day later (so newer). */
function add(note, category, amount, extra = {}) {
  day += 1;
  const date = new Date(2024, 0, 1 + day);
  const csv = `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;
  const now = new Date(2024, 0, 1 + day).toISOString();
  const row = { report_group: amount < 0 ? "expense" : "income", debt_id: null, transfer_id: null, deleted_at: null, ...extra };
  h.raw()
    .prepare(
      `INSERT INTO transactions (uid, note, amount, category, report_group, debt_id, transfer_id, account, currency, date, event, exclude_report, important, created_at, updated_at, deleted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Cash', 'VND', ?, '', 0, 0, ?, ?, ?)`
    )
    .run(`r-${day}-${Math.random()}`, note, amount, category, row.report_group, row.debt_id, row.transfer_id, csv, now, now, row.deleted_at);
}
async function fresh() {
  h.freshDb();
  await db.initDb();
  history.resetCategoryIndex();
  day = 0;
}
const CATEGORIES = ["Breakfast", "Commute", "Coffee & drinks", "Eating out", "Ride-hailing & taxi", "Selling items", "Family trip"];

test("note keys: amounts, dates, accents, case, punctuation and spacing set aside", () => {
  assert.equal(g.noteKey("Ăn trưa 50k 12/11"), "an trua");
  assert.equal(g.noteKey("  CAFE   Highlands, 45.000đ "), "cafe highlands");
  assert.equal(g.noteKey("Đổ xăng 1tr5 ngày 3/4/2026"), "do xang ngay");
  assert.equal(g.noteKey("120000 VND"), "");
});

test("an exact match beats the keyword rules (form and local Smart Notes)", async () => {
  await fresh();
  add("Cafe sáng", "Breakfast", -30000);
  add("cafe sang 25k", "Breakfast", -25000);
  // The keyword rules alone say coffee.
  assert.equal(sp.keywordCategory("cafe sang", CATEGORIES, -1), "Coffee & drinks");
  assert.deepEqual(await history.guessCategory("Cafe sáng 35k", -1), { category: "Breakfast", match: "exact", rows: 2 });
  assert.equal(await suggestedCategory("Cafe sáng 35k", -1, CATEGORIES), "Breakfast");

  const settings = sp.DEFAULT_SMART_PARSER_SETTINGS;
  const context = { categories: CATEGORIES, accounts: ["Cash"] };
  const [withHistory] = await sp.parseSmartNote("cafe sáng 35k", settings, { ...context, history: await history.loadCategoryIndex() });
  assert.equal(withHistory.category, "Breakfast");
  const [without] = await sp.parseSmartNote("cafe sáng 35k", settings, context);
  assert.equal(without.category, "Coffee & drinks");
});

test("a close note: more words, or the last word still being typed", async () => {
  await fresh();
  for (let i = 0; i < 3; i++) add("Grab đi làm", "Commute", -40000);
  assert.deepEqual(await history.guessCategory("grab di lam sang nay", -1), { category: "Commute", match: "near", rows: 3 });
  assert.deepEqual(await history.guessCategory("grab di l", -1), { category: "Commute", match: "near", rows: 3 });
  assert.equal(await suggestedCategory("Grab đi làm sáng nay", -1, CATEGORIES), "Commute");
});

test("not sure enough: the keyword rules decide", async () => {
  await fresh();
  // One close row is not enough.
  add("taxi ve que", "Family trip", -300000);
  assert.equal(await history.guessCategory("taxi ve que nha", -1), null);
  assert.equal(await suggestedCategory("taxi ve que nha", -1, CATEGORIES), "Ride-hailing & taxi");
  // Close rows split between two categories: no clear winner.
  add("taxi san bay", "Family trip", -200000);
  add("taxi san bay", "Commute", -200000);
  add("taxi san bay di", "Family trip", -200000);
  add("taxi san bay di", "Commute", -200000);
  assert.equal(await history.guessCategory("taxi san bay di som", -1), null);
  // The very same note filed three different ways: no guess either.
  add("an vat", "Breakfast", -10000);
  add("an vat", "Eating out", -10000);
  add("an vat", "Coffee & drinks", -10000);
  assert.equal(await history.guessCategory("an vat", -1), null);
  // Nothing at all: the Settings default for Smart Notes.
  const [parsed] = await sp.parseSmartNote("zzq 20k", sp.DEFAULT_SMART_PARSER_SETTINGS, {
    categories: CATEGORIES,
    accounts: ["Cash"],
    history: await history.loadCategoryIndex(),
    defaultCategory: "Food & Beverage"
  });
  assert.equal(parsed.category, "Food & Beverage");
});

test("debt rows, transfers, deleted rows and the other sign do not count", async () => {
  await fresh();
  add("tra no Lan", "Eating out", -100000, { debt_id: 1 });
  add("tra no Lan", "Eating out", -100000, { report_group: "debt" });
  add("chuyen sang vi", "Eating out", -500000, { transfer_id: "t-1", report_group: "transfer" });
  add("quan nuong", "Eating out", -200000, { deleted_at: new Date().toISOString() });
  assert.equal(await history.guessCategory("tra no Lan", -1), null);
  assert.equal(await history.guessCategory("chuyen sang vi", -1), null);
  assert.equal(await history.guessCategory("quan nuong", -1), null);
  add("ban do cu", "Selling items", 150000);
  assert.equal(await history.guessCategory("ban do cu", -1), null, "an income row says nothing about an expense");
  assert.equal((await history.guessCategory("ban do cu", 1))?.category, "Selling items");
  assert.equal((await history.guessCategory("ban do cu", 0))?.category, "Selling items");
});

test("recent rows weigh more, but the usual category still wins", async () => {
  await fresh();
  for (let i = 0; i < 8; i++) add("com trua", "Eating out", -35000);
  add("com trua", "Breakfast", -35000);
  assert.equal((await history.guessCategory("com trua", -1))?.category, "Eating out");
  for (let i = 0; i < 5; i++) add("com trua", "Breakfast", -35000);
  assert.equal((await history.guessCategory("com trua", -1))?.category, "Breakfast", "the user changed their mind");
});

test("a saved row is used by the next guess (the index follows the rows)", async () => {
  await fresh();
  assert.equal(await history.guessCategory("phi gui xe", -1), null);
  add("phi gui xe", "Commute", -5000);
  assert.equal((await history.guessCategory("phi gui xe", -1))?.category, "Commute");
  h.raw().prepare("UPDATE transactions SET category = 'Family trip', updated_at = ? WHERE note = 'phi gui xe'").run(new Date().toISOString());
  assert.equal((await history.guessCategory("phi gui xe", -1))?.category, "Family trip");
});

/** A form: the draft, what was applied, guesses answered when the test says. */
function form(draft, editing = false) {
  const state = { draft: { ...draft }, applied: [] };
  const pending = [];
  const suggester = new CategorySuggester({
    getDraft: () => state.draft,
    apply: (base, category) => {
      state.applied.push(category);
      state.draft = { ...base, category };
    },
    guess: (note) =>
      new Promise((resolve) => pending.push(() => resolve(note.includes("cafe") ? "Breakfast" : note.includes("grab") ? "Commute" : null)))
  });
  suggester.open(state.draft, editing);
  const type = async (note) => {
    state.draft = { ...state.draft, note };
    if (!suggester.wants(note)) return;
    const running = suggester.suggest(note);
    while (pending.length) pending.shift()();
    await running;
  };
  return { state, suggester, pending, type };
}
const blank = { note: "", amount: -0, category: "Food & Beverage", reportGroup: "expense", debtId: null };

test("form: the Settings default gives way to the note's category", async () => {
  const f = form(blank);
  await f.type("cafe sang");
  assert.equal(f.state.draft.category, "Breakfast");
  await f.type("grab di lam");
  assert.equal(f.state.draft.category, "Commute");
  // A note that points nowhere, or no note: back to the default.
  await f.type("zzq");
  assert.equal(f.state.draft.category, "Food & Beverage");
  await f.type("cafe");
  await f.type("");
  assert.equal(f.state.draft.category, "Food & Beverage");
});

test("another form's draft (a split's own part): its sign is asked, the note sets the category until one is picked", async () => {
  const state = { draft: { note: "", category: "Other" } };
  const signs = [];
  const suggester = new CategorySuggester({
    getDraft: () => state.draft,
    apply: (base, category) => (state.draft = { ...base, category }),
    guess: async (note, sign) => {
      signs.push(sign);
      return note.includes("cafe") ? "Breakfast" : null;
    },
    sign: () => -1,
    fixed: () => false
  });
  suggester.open(state.draft, false);
  state.draft = { ...state.draft, note: "cafe sang" };
  await suggester.suggest("cafe sang");
  assert.equal(state.draft.category, "Breakfast");
  assert.deepEqual(signs, [-1]);
  suggester.markPicked();
  state.draft = { note: "cafe chieu", category: "Eating out" };
  assert.equal(suggester.wants("cafe chieu"), false);
  await suggester.suggest("cafe chieu");
  assert.equal(state.draft.category, "Eating out");
});

test("isGuess: only the category the note put there, until one is picked", async () => {
  const state = { draft: { note: "", category: "Debt - payment" } };
  const suggester = new CategorySuggester({
    getDraft: () => state.draft,
    apply: (base, category) => (state.draft = { ...base, category }),
    guess: async (note) => (note.includes("cafe") ? "Breakfast" : null),
    sign: () => -1,
    fixed: () => false
  });
  suggester.open(state.draft, false);
  assert.equal(suggester.isGuess("Debt - payment"), false);
  state.draft = { ...state.draft, note: "cafe sang" };
  await suggester.suggest("cafe sang");
  assert.equal(suggester.isGuess("Breakfast"), true);
  assert.equal(suggester.isGuess("Eating out"), false);
  suggester.markPicked();
  assert.equal(suggester.isGuess("Breakfast"), false);
});

test("form: a category the user picked is never replaced", async () => {
  const f = form(blank);
  f.suggester.markPicked();
  f.state.draft = { ...f.state.draft, category: "Eating out" };
  await f.type("cafe sang");
  assert.equal(f.state.draft.category, "Eating out");
  assert.deepEqual(f.state.applied, []);

  // Picked while a guess was still running.
  const g2 = form(blank);
  g2.state.draft = { ...g2.state.draft, note: "cafe sang" };
  const running = g2.suggester.suggest("cafe sang");
  g2.suggester.markPicked();
  g2.state.draft = { ...g2.state.draft, category: "Eating out" };
  while (g2.pending.length) g2.pending.shift()();
  await running;
  assert.equal(g2.state.draft.category, "Eating out");
});

test("form: an edited row, a stale guess and the opening note change nothing", async () => {
  const edit = form({ ...blank, note: "old", category: "Eating out" }, true);
  await edit.type("cafe sang");
  assert.equal(edit.state.draft.category, "Eating out");

  // The note changed while the guess ran: that guess is dropped.
  const f = form(blank);
  f.state.draft = { ...f.state.draft, note: "cafe" };
  const running = f.suggester.suggest("cafe");
  f.state.draft = { ...f.state.draft, note: "cafe s" };
  while (f.pending.length) f.pending.shift()();
  await running;
  assert.equal(f.state.draft.category, "Food & Beverage");

  // A Smart Notes draft opens with its own category: kept until the note is changed.
  const draft = form({ ...blank, note: "cafe sang", category: "Coffee & drinks" });
  assert.equal(draft.suggester.wants("cafe sang"), false);
});

test("about 10k rows: index built quickly, guesses do not slow typing", async () => {
  await fresh();
  const places = ["cho", "sieu thi", "quan", "tiem", "shop", "nha hang", "cafe", "tram", "cua hang", "kiosk"];
  const things = ["rau", "thit", "banh", "sua", "ao", "giay", "xang", "ve", "thuoc", "sach", "nuoc", "keo"];
  const cats = ["Groceries", "Clothes", "Fuel", "Books", "Medicine", "Eating out", "Coffee & drinks"];
  const insert = h.raw().prepare(
    `INSERT INTO transactions (uid, note, amount, category, report_group, account, currency, date, event, exclude_report, important, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'expense', 'Cash', 'VND', ?, '', 0, 0, ?, ?)`
  );
  h.raw().exec("BEGIN");
  for (let i = 0; i < 10000; i++) {
    // About 3000 different notes (digits spelled as letters: numbers are not part of a note's key).
    const word = (n) => n.toString(36).replace(/[0-9]/g, (d) => "abcdefghij"[Number(d)]);
    const note = `${things[i % things.length]} ${places[(i * 7) % places.length]} ${word(i % 3000)} ${i % 300}k`;
    const date = `${String((i % 28) + 1).padStart(2, "0")}/${String((i % 12) + 1).padStart(2, "0")}/2025`;
    insert.run(`p-${i}`, note, -1000 * ((i % 90) + 1), cats[(i * 3) % cats.length], date, "2025-01-01T00:00:00.000Z", "2025-01-01T00:00:00.000Z");
  }
  h.raw().exec("COMMIT");

  let started = performance.now();
  const index = await history.loadCategoryIndex();
  const buildMs = performance.now() - started;
  assert.ok(index.exact.size > 2000, `${index.exact.size} notes indexed`);
  assert.ok(buildMs < 2000, `build took ${buildMs.toFixed(0)} ms`);
  // Built in parts (the app) or at once: the same index.
  const whole = g.buildCategoryIndex(await history.listCategoryHistoryRows());
  assert.deepEqual(index.keys, whole.keys);
  assert.deepEqual([...index.exact.entries()].slice(0, 50), [...whole.exact.entries()].slice(0, 50));

  const queries = ["rau cho", "thit sieu", "banh quan", "xang tram", "ao shop moi", "zzq", "c", "sua cua hang", "thuoc kiosk 20k", "sach tiem"];
  started = performance.now();
  for (let round = 0; round < 20; round++) for (const q of queries) g.guessCategoryFromHistory(index, q, -1);
  const perGuess = (performance.now() - started) / (20 * queries.length);
  assert.ok(perGuess < 20, `a guess took ${perGuess.toFixed(2)} ms`);

  // Unchanged rows: the next guess reuses the index (only the cheap check runs).
  started = performance.now();
  await history.guessCategory("rau cho", -1);
  assert.ok(performance.now() - started < 200, "the index was built again");
  assert.equal(await history.loadCategoryIndex(), index);
});
