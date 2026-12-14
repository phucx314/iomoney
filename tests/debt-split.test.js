// Splitting one debt between several people: who owes what, one debt each saved together (or none),
// the ledger rows when money moved, the "By debt" grouping, the group_id column and backups.
// Made-up people and amounts only.
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const db = require(path.join(BUILD, "data/db.js"));
const csv = require(path.join(BUILD, "data/csv.js"));
const nativeBackup = require(path.join(BUILD, "data/nativeBackup.js"));
const split = require(path.join(BUILD, "domain/debtSplit.js"));
const subs = require(path.join(BUILD, "domain/subscriptions.js"));
const grouping = require(path.join(BUILD, "features/ledger/components/debtGrouping.js"));
const q = (s, ...p) => h.raw().prepare(s).all(...p);
const one = (s, ...p) => h.raw().prepare(s).get(...p);
async function test(name, fn) {
  return nodeTest(name, async () => {
    await fn();
  });
}

const day = "01/12/2026";
const person = (name, share = null) => ({ counterpartyId: null, name, share });
const known = (id, share = null) => ({ counterpartyId: id, name: "", share });
const splitDraft = (people, extra = {}, splitExtra = {}) => ({
  counterpartyId: null,
  newCounterpartyName: "",
  newCounterpartyType: "person",
  direction: "they_owe_me",
  kind: "cash",
  amount: 1000000,
  category: "",
  account: "Cash",
  date: day,
  dueDate: "",
  note: "Tiền điện t12",
  ...extra,
  split: { ...split.EMPTY_SPLIT, myCategory: "Bills", people, ...splitExtra }
});

(async () => {
  // ---------------------------------------------------------------------------
  // Who owes what
  // ---------------------------------------------------------------------------

  await test("even, me included: 1.000.000 between 4 and me is 200.000 each", () => {
    const r = split.splitDebt(1000000, [person("A"), person("B"), person("C"), person("D")], true, "even");
    assert.deepEqual(r, { shares: [200000, 200000, 200000, 200000], mine: 200000, problem: "" });
  });

  await test("even, me not in: the 4 people share it all, the odd dong to the first", () => {
    const r = split.splitDebt(1000000, [person("A"), person("B"), person("C")], false, "even");
    assert.deepEqual(r, { shares: [333334, 333333, 333333], mine: 0, problem: "" });
  });

  await test("an odd total with me in: the odd dong are mine", () => {
    const r = split.splitDebt(1000003, [person("A"), person("B"), person("C"), person("D")], true, "even");
    assert.deepEqual(r.shares, [200000, 200000, 200000, 200000]);
    assert.equal(r.mine, 200003);
  });

  await test("amount for each: set amounts as typed, empty boxes share the rest evenly", () => {
    const r = split.splitDebt(1000000, [person("A", 300000), person("B"), person("C")], true, "custom");
    assert.deepEqual(r.shares, [300000, 233333, 233333]);
    assert.equal(r.mine, 233334);
    // every box set, me not in: they must add up to the total
    assert.equal(split.splitDebt(1000000, [person("A", 600000), person("B", 400000)], false, "custom").problem, "");
    assert.equal(split.splitDebt(1000000, [person("A", 600000), person("B", 300000)], false, "custom").problem, "short");
    assert.equal(split.splitDebt(1000000, [person("A", 900000), person("B", 300000)], true, "custom").problem, "over");
    // the boxes count only in "amount for each"
    assert.deepEqual(split.splitDebt(1000000, [person("A", 900000), person("B")], true, "even").shares, [333333, 333333]);
  });

  await test("what cannot be saved: fewer than two people, no total, a part of zero", () => {
    assert.equal(split.splitDebt(1000000, [person("A")], true, "even").problem, "empty");
    assert.equal(split.splitDebt(0, [person("A"), person("B")], true, "even").problem, "empty");
    assert.equal(split.splitDebt(2, [person("A"), person("B"), person("C")], true, "even").problem, "zero");
  });

  await test("shared subscriptions split as before (me in, odd dong to me)", () => {
    const members = [{ uid: "m1", counterpartyUid: "p1", share: null }, { uid: "m2", counterpartyUid: "p2", share: 50000 }];
    assert.deepEqual(subs.splitShares(260001, members), {
      shares: [{ memberUid: "m1", counterpartyUid: "p1", amount: 105000 }, { memberUid: "m2", counterpartyUid: "p2", amount: 50000 }],
      mine: 105001,
      valid: true
    });
  });

  await test("me only when they owe me; saved groups read back tidy", () => {
    assert.equal(split.splitIncludesMe({ includeMe: true }, "they_owe_me"), true);
    assert.equal(split.splitIncludesMe({ includeMe: true }, "i_owe_them"), false);
    assert.deepEqual(split.parseSavedGroups('[{"name":" Phòng 4B ","counterpartyIds":[1,2,"x"]},{"name":"","counterpartyIds":[1,2]},{"name":"Solo","counterpartyIds":[3]}]'), [
      { name: "Phòng 4B", counterpartyIds: [1, 2] }
    ]);
    assert.deepEqual(split.parseSavedGroups("not json"), []);
    const groups = split.withSavedGroup([{ name: "Phòng 4B", counterpartyIds: [1, 2] }], { name: "phòng 4b", counterpartyIds: [1, 2, 3, 3] });
    assert.deepEqual(groups, [{ name: "phòng 4b", counterpartyIds: [1, 2, 3] }]);
  });

  // ---------------------------------------------------------------------------
  // Saving
  // ---------------------------------------------------------------------------

  h.freshDb();
  await db.initDb();
  const lanId = await db.createDebt({ ...splitDraft([]), split: null, kind: "deferred", category: "Bills", amount: 10000, newCounterpartyName: "Lan Test", note: "" });
  const lan = one("SELECT counterparty_id AS id FROM debts WHERE id = ?", lanId).id;
  const minh = one("SELECT counterparty_id AS id FROM debts WHERE id = ?", await db.createDebt({ ...splitDraft([]), split: null, kind: "deferred", category: "Bills", amount: 10000, newCounterpartyName: "Minh Test", note: "" })).id;

  await test("money moved, me in: one debt each under one group, and the account loses the total once", async () => {
    const before = q("SELECT COALESCE(SUM(amount), 0) AS s FROM transactions WHERE deleted_at IS NULL AND account = 'Cash'")[0].s;
    const saved = await db.createDebtGroup(splitDraft([known(lan), known(minh), person("Tú Test"), person("Vy Test")], {}, { saveAs: "Phòng 4B" }));
    assert.equal(saved.debtIds.length, 4);
    const rows = q(`SELECT principal, group_id, note, direction, kind FROM debts WHERE id IN (${saved.debtIds.join(",")})`);
    assert.ok(rows.every((row) => row.principal === 200000 && row.group_id === saved.groupId && row.note === "Tiền điện t12"));
    assert.ok(saved.groupId.startsWith("group"));
    // Their parts as money lent (one opening row each), my part as one expense.
    const opening = q(`SELECT amount, report_group FROM transactions WHERE debt_id IN (${saved.debtIds.join(",")}) AND deleted_at IS NULL`);
    assert.deepEqual(opening.map((row) => row.amount), [-200000, -200000, -200000, -200000]);
    assert.ok(opening.every((row) => row.report_group === "debt"));
    const mine = q("SELECT amount, category, report_group FROM transactions WHERE debt_id IS NULL AND debt_payment_id IS NULL AND deleted_at IS NULL AND note = 'Tiền điện t12'");
    assert.deepEqual(mine, [{ amount: -200000, category: "Bills", report_group: "expense" }]);
    const after = q("SELECT COALESCE(SUM(amount), 0) AS s FROM transactions WHERE deleted_at IS NULL AND account = 'Cash'")[0].s;
    assert.equal(after - before, -1000000);
    // Kept as a group for next time, with the new people's ids.
    const groups = await db.listSplitGroups();
    assert.deepEqual(groups, [{ name: "Phòng 4B", counterpartyIds: saved.counterpartyIds }]);
    assert.ok(saved.counterpartyIds.includes(lan) && saved.counterpartyIds.includes(minh));
  });

  await test("each debt of a split is paid and deleted on its own", async () => {
    const debts = (await db.listDebtSummaries()).filter((debt) => debt.groupId);
    await db.recordDebtPayment({ debtId: debts[0].id, amount: 200000, date: day, note: "", account: "Cash" });
    const paid = await db.getDebtSummary(debts[0].id);
    assert.equal(paid.status, "settled");
    assert.ok((await db.listDebtSummaries()).filter((debt) => debt.groupId && debt.id !== debts[0].id).every((debt) => debt.status === "open"));
    await db.deleteDebt(debts[1].id);
    assert.equal((await db.listDebtSummaries()).filter((debt) => debt.groupId).length, 3);
  });

  await test("one undo takes back the whole split, my part included", async () => {
    const saved = await db.createDebtGroup(splitDraft([known(lan), known(minh)], { amount: 300000, note: "Pizza test" }));
    const undo = (await db.listUndoItems())[0];
    await db.undoItem(undo.id);
    assert.deepEqual(q(`SELECT id FROM debts WHERE id IN (${saved.debtIds.join(",")}) AND deleted_at IS NULL`), []);
    assert.deepEqual(q("SELECT id FROM transactions WHERE note = 'Pizza test' AND deleted_at IS NULL"), []);
  });

  await test("I owe several people: nothing is mine, each lent me their part", async () => {
    const saved = await db.createDebtGroup(splitDraft([known(lan), known(minh)], { direction: "i_owe_them", kind: "deferred", category: "Bills", amount: 500000, note: "Vay test" }, { includeMe: true }));
    assert.deepEqual(q(`SELECT principal FROM debts WHERE id IN (${saved.debtIds.join(",")})`).map((row) => row.principal), [250000, 250000]);
    assert.deepEqual(q("SELECT id FROM transactions WHERE note = 'Vay test'"), [], "nothing moves now");
  });

  await test("any error saves nothing: no debt, no new person, no ledger row", async () => {
    // Two people called the same: the typed name cannot say which, so the split fails on its last person.
    await db.createDebt({ ...splitDraft([]), split: null, kind: "deferred", category: "Bills", amount: 1000, newCounterpartyName: "Hùng Test", note: "" });
    h.raw().prepare("INSERT INTO counterparties (uid, name, type, phone, note, created_at, updated_at) VALUES ('party-dup', 'Hùng Test', 'person', '', '', 'x', 'x')").run();
    const count = (table) => one(`SELECT COUNT(*) AS n FROM ${table}`).n;
    const before = [count("debts"), count("counterparties"), count("transactions")];
    await assert.rejects(() => db.createDebtGroup(splitDraft([person("Mới Test"), known(lan), person("Hùng Test")])), /Several people/);
    assert.deepEqual([count("debts"), count("counterparties"), count("transactions")], before);
    // The same person twice, or a split that does not add up, is refused before anything is written.
    await assert.rejects(() => db.createDebtGroup(splitDraft([known(lan), known(lan)])), /twice/);
    await assert.rejects(() => db.createDebtGroup(splitDraft([known(lan), known(minh)], {}, { mode: "custom", people: [known(lan, 900000), known(minh, 300000)] })), /more than the total/);
    await assert.rejects(() => db.createDebtGroup(splitDraft([known(lan), known(minh)], {}, { myCategory: "" })), /your part/);
    assert.deepEqual([count("debts"), count("counterparties"), count("transactions")], before);
  });

  // ---------------------------------------------------------------------------
  // "By debt": a split is one row
  // ---------------------------------------------------------------------------

  await test("By debt: a split's debts are one row where its first debt is; a lone one is a plain row", async () => {
    const all = await db.listDebtSummaries();
    const items = grouping.debtListItems(all);
    const splits = items.filter((item) => item.type === "split");
    const room = splits.find((item) => item.debts[0].note === "Tiền điện t12");
    assert.equal(room.debts.length, 3);
    assert.equal(room.settledCount, 1);
    assert.equal(room.principal, 600000);
    assert.equal(room.remaining, 400000);
    assert.equal(items.filter((item) => item.type === "debt" && item.debt.groupId === room.groupId).length, 0);
    // Filtered down to one of its debts, it is listed as that debt.
    const lone = grouping.debtListItems(all.filter((debt) => debt.groupId !== room.groupId || debt.id === room.debts[0].id));
    assert.ok(lone.some((item) => item.type === "debt" && item.debt.id === room.debts[0].id));
    assert.ok(!lone.some((item) => item.type === "split" && item.groupId === room.groupId));
  });

  // ---------------------------------------------------------------------------
  // The column and backups
  // ---------------------------------------------------------------------------

  await test("CSV v11 carries the group; restoring it keeps the split; a v10 file still reads", async () => {
    const { csv: text } = await nativeBackup.buildNativeCsv();
    assert.equal(csv.iomoneyCsvVersion(text), "11");
    const parsed = csv.parseIOMoneyCsv(text);
    assert.deepEqual(parsed.invalidRows, []);
    // Deleted rows travel too (Trash); the live ones are the room split and the loan split.
    assert.equal(new Set(parsed.debts.map((debt) => debt.groupId).filter(Boolean)).size, 3);
    assert.equal(new Set(parsed.debts.filter((debt) => !debt.deletedAt).map((debt) => debt.groupId).filter(Boolean)).size, 2);
    // A v10 file: no group column.
    const rows = csv.parseCsv(text);
    const v10 = rows
      .map((cells, index) => (index === 0 ? cells.slice(0, -1) : [cells[0] === "11" ? "10" : cells[0], ...cells.slice(1, -1)]))
      .map((cells) => cells.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    assert.equal(csv.iomoneyCsvVersion(v10), "10");
    const p10 = csv.parseIOMoneyCsv(v10);
    assert.deepEqual(p10.invalidRows, []);
    assert.equal(p10.debts.length, parsed.debts.length);
    assert.ok(p10.debts.every((debt) => debt.groupId === ""));
    // Into an empty phone: the group comes back with the debts.
    h.freshDb();
    await db.initDb();
    await db.importNativeCounterparties(parsed.counterparties);
    await db.importNativeDebts(parsed.debts);
    const restored = q("SELECT group_id FROM debts WHERE group_id <> ''");
    assert.equal(restored.length, parsed.debts.filter((debt) => debt.groupId).length);
  });

  await test("migration: a database from before splits gets the column, its debts on their own", async () => {
    h.freshDb();
    await db.initDb();
    h.raw().exec("ALTER TABLE debts DROP COLUMN group_id");
    h.raw().prepare("INSERT INTO counterparties (uid, name, type, phone, note, created_at, updated_at) VALUES ('party-old', 'Cũ Test', 'person', '', '', 'x', 'x')").run();
    h.raw()
      .prepare("INSERT INTO debts (uid, counterparty_id, direction, kind, principal, category, account, date, due_date, note, created_at, updated_at) VALUES ('debt-old', 1, 'they_owe_me', 'deferred', 5000, 'Bills', NULL, ?, '', 'old', 'x', 'x')")
      .run(day);
    await db.initDb();
    assert.ok(q("PRAGMA table_info(debts)").some((column) => column.name === "group_id"));
    assert.equal(one("SELECT group_id FROM debts WHERE uid = 'debt-old'").group_id, "");
    const [old] = await db.listDebtSummaries();
    assert.equal(old.groupId, "");
    assert.equal(grouping.debtListItems([old])[0].type, "debt");
  });
})();
