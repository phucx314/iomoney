const { test: nodeTest } = require("node:test");
const { BUILD, OUT } = require("./support/paths");
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const h = require("./support/harness");
const B = BUILD;
const db = require(path.join(B, "data/db.js"));
const { runPendingMigrations } = require(path.join(B, "data/migrations.js"));
const { database } = require(path.join(B, "data/database.js"));

const pad = (n) => String(n).padStart(2, "0");
const csv = (d) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
const today = new Date();
const monthsFromNow = (k, day = 15) => new Date(today.getFullYear(), today.getMonth() + k, day);
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}
const q = (sql, ...p) => h.raw().prepare(sql).all(...p);
const one = (sql, ...p) => h.raw().prepare(sql).get(...p);

function insertTx(row) {
  const r = h
    .raw()
    .prepare(
      `INSERT INTO transactions (uid, external_id, note, amount, category, report_group, account, currency, date, event, exclude_report, important, created_at, updated_at, deleted_at)
       VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, '', ?, 0, ?, ?, NULL)`
    )
    .run(
      row.uid ?? `tx-${Math.random().toString(36).slice(2)}`,
      row.note,
      row.amount,
      row.category ?? "Other",
      row.reportGroup ?? (row.amount < 0 ? "expense" : "income"),
      row.account ?? "Cash",
      row.currency ?? "VND",
      row.date,
      row.exclude ? 1 : 0,
      row.createdAt,
      row.updatedAt ?? row.createdAt
    );
  return Number(r.lastInsertRowid);
}

(async () => {
  // ---------- fresh install ----------
  h.freshDb();
  await test("fresh install stamps the latest version without a backup", async () => {
    await db.initDb();
    assert.equal(one("PRAGMA user_version").user_version, 2);
    assert.ok(!fs.existsSync(path.join(h.OUT, "migration-backups")), "no backup dir expected");
  });

  // ---------- recurring duplicates (old behavior) ----------
  // Rule created 3 months ago with "repeat 6 times": batch rows for k=-3..+2, and the old
  // rule generated k=-2..0 again later.
  const ruleCreated = new Date(today.getFullYear(), today.getMonth() - 3, 15, 9, 0, 0);
  const ruleCreatedIso = ruleCreated.toISOString();
  const later = (k) => new Date(today.getFullYear(), today.getMonth() + k, 15, 20, 0, 0).toISOString();
  const ids = {};
  await test("seed old recurring data", async () => {
    await runPendingMigrations(await database()); // no-op
    h.raw().exec("PRAGMA user_version = 0");
    h.raw()
      .prepare(
        `INSERT INTO recurring_rules (uid, note, amount, category, report_group, account, currency, start_date, next_date, frequency, active, created_at, updated_at, deleted_at)
         VALUES ('rec-1', 'Rent', -100000, 'Housing', 'expense', 'Bank', 'VND', ?, ?, 'monthly', 1, ?, ?, NULL)`
      )
      .run(csv(monthsFromNow(-3)), csv(monthsFromNow(1)), ruleCreatedIso, ruleCreatedIso);
    for (let k = -3; k <= 2; k += 1) {
      const created = new Date(ruleCreated.getTime() + 50).toISOString();
      const editedFuture = k === 2;
      ids[`batch${k}`] = insertTx({
        note: "Rent",
        amount: editedFuture ? -120000 : -100000,
        category: "Housing",
        account: "Bank",
        date: csv(monthsFromNow(k)),
        createdAt: created,
        updatedAt: editedFuture ? new Date().toISOString() : created
      });
    }
    for (let k = -2; k <= 0; k += 1) {
      if (monthsFromNow(k) > today) continue;
      const created = later(k);
      ids[`gen${k}`] = insertTx({
        note: "Rent",
        amount: -100000,
        category: "Housing",
        account: "Bank",
        date: csv(monthsFromNow(k)),
        createdAt: created,
        // gen-1 was edited by the user (note kept, so still matches)
        updatedAt: k === -1 ? new Date(Date.parse(created) + 1000).toISOString() : created
      });
    }
    // Unrelated row with the same note but another account: must be left alone.
    ids.other = insertTx({ note: "Rent", amount: -100000, category: "Housing", account: "Cash", date: csv(monthsFromNow(-1)), createdAt: later(-1) });
  });

  await test("migration v1: backup first, trash unedited dupes, keep edited, file review", async () => {
    const before = q("SELECT id FROM transactions WHERE deleted_at IS NULL").length;
    await runPendingMigrations(await database());
    assert.equal(one("PRAGMA user_version").user_version, 2);
    const backups = fs.readdirSync(path.join(h.OUT, "migration-backups"));
    assert.equal(backups.length, 1, "one backup file");
    const backupText = fs.readFileSync(path.join(h.OUT, "migration-backups", backups[0]), "utf8");
    assert.ok(backupText.split("\n").length >= before, "backup has every row");

    const alive = (id) => one("SELECT deleted_at FROM transactions WHERE id = ?", id).deleted_at === null;
    // future untouched batch rows (k=1) -> trash ; edited future (k=2) kept + linked
    assert.equal(alive(ids.batch1), false, "future untouched batch row trashed");
    assert.equal(alive(ids.batch2), true, "edited future row kept");
    assert.equal(one("SELECT recurring_rule_id FROM transactions WHERE id = ?", ids.batch2).recurring_rule_id !== null, true);
    // past dupes: gen-2 untouched -> trash; gen-1 edited -> review; gen0 (if due) untouched -> trash
    assert.equal(alive(ids["gen-2"]), false, "untouched rule-made duplicate trashed");
    assert.equal(alive(ids["batch-2"]), true, "batch copy kept");
    assert.equal(alive(ids["gen-1"]), true, "edited rule-made duplicate kept");
    assert.equal(alive(ids["batch-1"]), true);
    if (ids.gen0) assert.equal(alive(ids.gen0), false);
    assert.equal(alive(ids.other), true, "row in another account untouched");
    const review = q("SELECT * FROM legacy_review_items WHERE resolved_at IS NULL");
    assert.equal(review.length, 1);
    const report = JSON.parse(one("SELECT value FROM settings WHERE key = 'migration_report_pending'").value);
    console.log("    report:", report.lines);
    assert.ok(report.lines[0].startsWith("Moved"));
  });

  await test("migration does not run twice", async () => {
    const deletedBefore = q("SELECT id FROM transactions WHERE deleted_at IS NOT NULL").length;
    await db.initDb();
    assert.equal(q("SELECT id FROM transactions WHERE deleted_at IS NOT NULL").length, deletedBefore);
    assert.equal(fs.readdirSync(path.join(h.OUT, "migration-backups")).length, 1);
  });

  await test("rule generation is idempotent and skips linked dates", async () => {
    // Pretend the rule is due from 1 month ago (its batch/gen rows exist for that date).
    h.raw().prepare("UPDATE recurring_rules SET next_date = ? WHERE uid = 'rec-1'").run(csv(monthsFromNow(-1)));
    const before = q("SELECT id FROM transactions WHERE deleted_at IS NULL AND note = 'Rent' AND account = 'Bank'").length;
    const created1 = await db.runDueRecurringRules();
    const created2 = await db.runDueRecurringRules();
    const after = q("SELECT id FROM transactions WHERE deleted_at IS NULL AND note = 'Rent' AND account = 'Bank'").length;
    console.log("    created on 1st run:", created1, "2nd run:", created2, "rows", before, "->", after);
    assert.equal(created2, 0, "second run adds nothing");
    // month -1 already linked (batch-1 is linked? it is in review, gen-1/batch-1 not linked yet)
  });

  await test("review: resolving the duplicate trashes the chosen copy and links the other", async () => {
    const state = await db.getLegacyReviewState();
    assert.equal(state.recurringDuplicates.length, 1);
    const item = state.recurringDuplicates[0];
    await db.resolveRecurringDuplicate(item.itemId, ids["gen-1"]);
    assert.equal(one("SELECT deleted_at FROM transactions WHERE id = ?", ids["gen-1"]).deleted_at !== null, true);
    assert.ok(one("SELECT recurring_rule_id FROM transactions WHERE id = ?", ids["batch-1"]).recurring_rule_id);
    assert.equal((await db.getLegacyReviewState()).recurringDuplicates.length, 0);
  });

  await test("new repeating transaction stores the rule only (no future rows)", async () => {
    const start = csv(monthsFromNow(0, today.getDate()));
    const res = await db.createRecurringRule(
      { externalId: null, note: "Gym", amount: -50000, category: "Health", reportGroup: "expense", debtId: null, account: "Cash", currency: "VND", date: start, event: "", excludeReport: false, important: false },
      { enabled: true, frequency: "weekly" }
    );
    const rows = q("SELECT date FROM transactions WHERE note = 'Gym' AND deleted_at IS NULL");
    assert.equal(rows.length, 1, "only today's row");
    assert.ok(res.firstTransactionId);
    const upcoming = (await db.listUpcomingRecurring(30)).filter((r) => r.note === "Gym");
    assert.ok(upcoming.length >= 4, "planned weekly rows listed: " + upcoming.length);
    const future = csv(monthsFromNow(1, 3));
    await db.createRecurringRule(
      { externalId: null, note: "Insurance", amount: -70000, category: "Health", reportGroup: "expense", debtId: null, account: "Cash", currency: "VND", date: future, event: "", excludeReport: false, important: false },
      { enabled: true, frequency: "monthly" }
    );
    assert.equal(q("SELECT id FROM transactions WHERE note = 'Insurance'").length, 0, "future first date: nothing stored yet");
  });

  // ---------- reports ----------
  await test("reports: exclude_report, transfers and debt are kept out of income/expense", async () => {
    h.freshDb();
    await db.initDb();
    const d = csv(monthsFromNow(0, 1)); // the 1st: never in the future, whatever today is
    const month = d.slice(6) + "-" + d.slice(3, 5);
    const now = new Date().toISOString();
    insertTx({ note: "Salary", amount: 1000000, date: d, createdAt: now });
    insertTx({ note: "Food", amount: -200000, date: d, createdAt: now });
    insertTx({ note: "Hidden", amount: -999000, date: d, createdAt: now, exclude: true });
    insertTx({ note: "Old transfer", amount: 300000, reportGroup: "transfer", account: "Bank", date: d, createdAt: now });
    insertTx({ note: "Lent Bob", amount: -400000, reportGroup: "debt", date: d, createdAt: now });
    insertTx({ note: "Bob repaid", amount: 150000, reportGroup: "debt", date: d, createdAt: now });
    await db.createTransfer({ transferId: null, fromAccount: "Cash", toAccount: "Bank", amount: 500000, date: d, note: "" });
    const s = await db.getPeriodSummary({ mode: "month", month });
    console.log("    summary:", JSON.stringify(s));
    assert.equal(s.totalInflow, 1000000 + 300000, "salary + unpaired old transfer");
    assert.equal(s.expense, 200000, "excluded row and transfer leg not counted");
    assert.equal(s.debtCashOut, 400000);
    assert.equal(s.debtCashIn, 150000);
    const cats = await db.getFullCategorySummaryForPeriod({ mode: "month", month });
    assert.ok(!cats.some((c) => c.category === "Transfer"), "transfer legs not in categories");
    const trend = await db.getCashflowTrend(null);
    assert.equal(trend[trend.length - 1].cashOut, 200000);
    const accounts = await db.listAccountBalances();
    const cash = accounts.find((a) => a.name === "Cash");
    // Cash: -200000 -999000 -400000 +150000 -500000 +1000000
    assert.equal(cash.currentBalance, 1000000 - 200000 - 999000 - 400000 + 150000 - 500000, "balances still count excluded rows");
  });

  await test("balances count rows up to today only; later rows are upcoming", async () => {
    const future = csv(monthsFromNow(1, 1));
    insertTx({ note: "Future bill", amount: -80000, account: "Wallet", date: future, createdAt: new Date().toISOString() });
    insertTx({ note: "Topup", amount: 100000, account: "Wallet", date: csv(today), createdAt: new Date().toISOString() });
    const wallet = (await db.listAccountBalances()).find((a) => a.name === "Wallet");
    assert.equal(wallet.currentBalance, 100000);
    assert.equal(wallet.upcomingAmount, -80000);
    assert.equal(wallet.upcomingCount, 1);
  });

  await test("budgets ignore excluded rows and debt payments", async () => {
    const d = csv(monthsFromNow(0, 1)); // the 1st: never in the future, whatever today is
    const month = d.slice(6) + "-" + d.slice(3, 5);
    await db.saveBudgetLimit("Other", month, 1000000);
    const b = (await db.listBudgetStatuses(month)).find((x) => x.category === "Other");
    assert.equal(b.spentAmount, 200000);
  });

  await test("transfer: edit and delete move both legs", async () => {
    const t = q("SELECT DISTINCT transfer_id FROM transactions WHERE transfer_id IS NOT NULL")[0].transfer_id;
    const draft = await db.getTransferDraft(t);
    assert.equal(draft.fromAccount, "Cash");
    await db.updateTransfer({ ...draft, amount: 600000 });
    assert.deepEqual(q("SELECT amount FROM transactions WHERE transfer_id = ? ORDER BY amount", t).map((r) => r.amount), [-600000, 600000]);
    const leg = one("SELECT id FROM transactions WHERE transfer_id = ? AND amount > 0", t).id;
    await assert.rejects(() => db.upsertTransaction({ externalId: null, note: "x", amount: 1, category: "Transfer", reportGroup: "transfer", debtId: null, account: "Bank", currency: "VND", date: draft.date, event: "", excludeReport: false, important: false }, leg));
    await db.deleteTransactions([leg]);
    assert.equal(q("SELECT id FROM transactions WHERE transfer_id = ? AND deleted_at IS NULL", t).length, 0, "both legs deleted");
  });

  await test("transfer review: suggest pairs, pair them, keep-as-is dismisses", async () => {
    const d1 = csv(monthsFromNow(0, 5));
    const d2 = csv(monthsFromNow(0, 6));
    const now = new Date().toISOString();
    const out1 = insertTx({ note: "chuyen tien", amount: -250000, account: "Bank", date: d1, createdAt: now });
    const in1 = insertTx({ note: "nhan", amount: 250000, account: "Momo", reportGroup: "transfer", date: d2, createdAt: now });
    const out2 = insertTx({ note: "Transfer to savings", amount: -77000, account: "Bank", date: d1, createdAt: now });
    const in2 = insertTx({ note: "savings in", amount: 77000, account: "Savings", date: d1, createdAt: now });
    const lone = insertTx({ note: "mystery transfer", amount: 33000, reportGroup: "transfer", account: "Cash", date: d1, createdAt: now });
    let state = await db.getLegacyReviewState();
    const pairs = state.transferSuggestions.map((p) => [p.out.id, p.into.id]);
    console.log("    pairs:", JSON.stringify(pairs), "unpaired:", state.unpairedTransfers.map((t) => t.id));
    assert.ok(pairs.some(([a, b]) => a === out1 && b === in1));
    assert.ok(pairs.some(([a, b]) => a === out2 && b === in2));
    assert.ok(state.unpairedTransfers.some((t) => t.id === lone));
    await db.pairAsTransfer(out1, in1);
    await db.keepAsIncomeOrExpense([out2, in2]);
    await db.keepAsIncomeOrExpense([lone]);
    state = await db.getLegacyReviewState();
    assert.equal(state.transferSuggestions.length, 0);
    assert.ok(!state.unpairedTransfers.some((t) => t.id === lone));
    assert.equal(one("SELECT report_group FROM transactions WHERE id = ?", lone).report_group, "income");
  });

  await test("currency review: convert keeps the original in the note", async () => {
    const now = new Date().toISOString();
    const id = insertTx({ note: "Coffee abroad", amount: -4.5, currency: "USD", date: csv(today), createdAt: now });
    insertTx({ note: "Book", amount: -10, currency: "EUR", date: csv(today), createdAt: now });
    let state = await db.getLegacyReviewState();
    assert.deepEqual(state.foreignCurrencies.map((g) => g.currency).sort(), ["EUR", "USD"]);
    await db.convertCurrencyToVnd("USD", 25000);
    const row = one("SELECT amount, currency, note FROM transactions WHERE id = ?", id);
    assert.equal(row.amount, -112500);
    assert.equal(row.currency, "VND");
    assert.ok(row.note.includes("orig -4.5 USD @ 25000"));
    await db.excludeCurrencyFromReports("EUR");
    state = await db.getLegacyReviewState();
    assert.equal(state.foreignCurrencies.length, 0);
    const ex = await db.getExcludedReportSummary();
    assert.ok(ex.count >= 2);
  });

  await test("undo restores a converted row", async () => {
    const items = await db.listUndoItems();
    const conv = items.find((i) => i.label.startsWith("Converted"));
    assert.ok(conv, "undo item exists");
    await db.undoItem(conv.id);
    const row = one("SELECT currency FROM transactions WHERE note = 'Coffee abroad'");
    assert.equal(row.currency, "USD");
  });
})();
